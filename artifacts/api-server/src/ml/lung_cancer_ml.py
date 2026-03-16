"""
Lung Cancer Survival Prediction - Machine Learning Pipeline
Production-ready ML system for predicting lung cancer patient survival.
"""

import numpy as np
import pandas as pd
import joblib
import json
import os
from datetime import datetime, date
from typing import Optional

# Scikit-learn imports
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.svm import SVC
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, roc_auc_score, confusion_matrix, roc_curve
)
from sklearn.pipeline import Pipeline
from sklearn.utils.class_weight import compute_class_weight
from imblearn.over_sampling import SMOTE

# XGBoost
try:
    import xgboost as xgb
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False

MODEL_SAVE_PATH = os.path.join(os.path.dirname(__file__), "best_model.joblib")
METADATA_SAVE_PATH = os.path.join(os.path.dirname(__file__), "model_metadata.json")


def generate_synthetic_dataset(n_samples: int = 5000, random_state: int = 42) -> pd.DataFrame:
    """Generate a realistic synthetic lung cancer dataset for training."""
    np.random.seed(random_state)

    n = n_samples

    # Demographics
    age = np.random.normal(60, 12, n).clip(25, 90).astype(int)
    gender = np.random.choice(["male", "female"], n, p=[0.55, 0.45])
    countries = ["USA", "UK", "Germany", "France", "Japan", "China", "Brazil", "India", "Australia", "Canada"]
    country = np.random.choice(countries, n)

    # Cancer features
    cancer_stage = np.random.choice(["Stage I", "Stage II", "Stage III", "Stage IV"], n, p=[0.25, 0.30, 0.25, 0.20])
    family_history = np.random.choice(["yes", "no"], n, p=[0.30, 0.70])
    smoking_status = np.random.choice(["never", "former", "current"], n, p=[0.35, 0.40, 0.25])

    # Medical metrics
    bmi = np.random.normal(26, 5, n).clip(15, 50)
    cholesterol_level = np.random.normal(200, 40, n).clip(100, 400)

    # Comorbidities
    hypertension = np.random.choice(["yes", "no"], n, p=[0.35, 0.65])
    asthma = np.random.choice(["yes", "no"], n, p=[0.15, 0.85])
    cirrhosis = np.random.choice(["yes", "no"], n, p=[0.08, 0.92])
    other_cancer = np.random.choice(["yes", "no"], n, p=[0.12, 0.88])

    # Treatment
    treatment_type = np.random.choice(["surgery", "chemotherapy", "radiation", "combined"], n, p=[0.25, 0.30, 0.20, 0.25])

    # Dates
    diagnosis_dates = [datetime(2018, 1, 1) + pd.Timedelta(days=int(d)) for d in np.random.randint(0, 365*4, n)]
    treatment_durations = np.random.randint(30, 730, n)

    # Survival label - based on clinically realistic factors
    survival_prob = np.full(n, 0.60)

    # Stage impact (strongest predictor)
    stage_map = {"Stage I": 0.30, "Stage II": 0.10, "Stage III": -0.15, "Stage IV": -0.35}
    for i, s in enumerate(cancer_stage):
        survival_prob[i] += stage_map[s]

    # Smoking impact
    smoke_map = {"never": 0.10, "former": 0.02, "current": -0.15}
    for i, s in enumerate(smoking_status):
        survival_prob[i] += smoke_map[s]

    # Treatment impact
    treat_map = {"surgery": 0.15, "combined": 0.10, "chemotherapy": 0.0, "radiation": -0.05}
    for i, t in enumerate(treatment_type):
        survival_prob[i] += treat_map[t]

    # Comorbidities impact
    for i in range(n):
        if hypertension[i] == "yes":
            survival_prob[i] -= 0.05
        if cirrhosis[i] == "yes":
            survival_prob[i] -= 0.10
        if other_cancer[i] == "yes":
            survival_prob[i] -= 0.12
        if asthma[i] == "yes":
            survival_prob[i] -= 0.03

    # Age impact
    survival_prob -= (age - 60) * 0.003

    # BMI impact (obesity or underweight worse)
    survival_prob -= np.abs(bmi - 24) * 0.005

    # Family history slight negative
    for i, fh in enumerate(family_history):
        if fh == "yes":
            survival_prob[i] -= 0.03

    # Clip and convert to binary with noise
    survival_prob = np.clip(survival_prob, 0.05, 0.95)
    noise = np.random.normal(0, 0.05, n)
    survived = (survival_prob + noise > 0.5).astype(int)

    df = pd.DataFrame({
        "id": range(1, n + 1),
        "age": age,
        "gender": gender,
        "country": country,
        "diagnosis_date": diagnosis_dates,
        "cancer_stage": cancer_stage,
        "family_history": family_history,
        "smoking_status": smoking_status,
        "bmi": bmi.round(1),
        "cholesterol_level": cholesterol_level.round(0).astype(int),
        "hypertension": hypertension,
        "asthma": asthma,
        "cirrhosis": cirrhosis,
        "other_cancer": other_cancer,
        "treatment_type": treatment_type,
        "end_treatment_date": [d + pd.Timedelta(days=int(td)) for d, td in zip(diagnosis_dates, treatment_durations)],
        "survived": survived
    })

    return df


def preprocess_data(df: pd.DataFrame):
    """
    Full preprocessing pipeline:
    - Drop irrelevant columns
    - Extract date features (treatment duration)
    - Encode categoricals
    - Normalize numerics
    Returns (X_processed, y, feature_names, scaler, encoders)
    """
    df = df.copy()

    # Drop id
    df.drop(columns=["id"], errors="ignore", inplace=True)

    # Extract treatment duration from dates
    if "diagnosis_date" in df.columns and "end_treatment_date" in df.columns:
        df["diagnosis_date"] = pd.to_datetime(df["diagnosis_date"], errors="coerce")
        df["end_treatment_date"] = pd.to_datetime(df["end_treatment_date"], errors="coerce")
        df["treatment_duration_days"] = (df["end_treatment_date"] - df["diagnosis_date"]).dt.days.fillna(0)
        df.drop(columns=["diagnosis_date", "end_treatment_date"], inplace=True)
    elif "diagnosis_date" in df.columns:
        df.drop(columns=["diagnosis_date"], inplace=True)
    elif "end_treatment_date" in df.columns:
        df.drop(columns=["end_treatment_date"], inplace=True)

    # Drop country (too many categories, low signal)
    df.drop(columns=["country"], errors="ignore", inplace=True)

    # Target
    y = df.pop("survived").values

    # Categorical columns to encode
    categorical_cols = ["gender", "cancer_stage", "family_history", "smoking_status",
                        "hypertension", "asthma", "cirrhosis", "other_cancer", "treatment_type"]

    encoders = {}
    for col in categorical_cols:
        if col in df.columns:
            le = LabelEncoder()
            df[col] = le.fit_transform(df[col].astype(str))
            encoders[col] = le

    # Handle missing values
    df.fillna(df.median(numeric_only=True), inplace=True)

    feature_names = df.columns.tolist()
    X = df.values

    # Normalize numerical features
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)

    return X_scaled, y, feature_names, scaler, encoders


def preprocess_single_patient(patient_data: dict, feature_names: list, scaler: StandardScaler, encoders: dict) -> np.ndarray:
    """Preprocess a single patient record using the fitted scaler and encoders."""
    df = pd.DataFrame([patient_data])

    # Drop id/country
    df.drop(columns=["id", "country"], errors="ignore", inplace=True)

    # Extract treatment duration
    if "diagnosis_date" in df.columns and "end_treatment_date" in df.columns:
        df["diagnosis_date"] = pd.to_datetime(df["diagnosis_date"], errors="coerce")
        df["end_treatment_date"] = pd.to_datetime(df["end_treatment_date"], errors="coerce")
        df["treatment_duration_days"] = (df["end_treatment_date"] - df["diagnosis_date"]).dt.days.fillna(180)
        df.drop(columns=["diagnosis_date", "end_treatment_date"], inplace=True)
    elif "diagnosis_date" in df.columns:
        df.drop(columns=["diagnosis_date"], inplace=True)
    elif "end_treatment_date" in df.columns:
        df.drop(columns=["end_treatment_date"], inplace=True)

    # Encode categoricals using fitted encoders
    for col, le in encoders.items():
        if col in df.columns:
            val = df[col].astype(str).values[0]
            if val not in le.classes_:
                val = le.classes_[0]
            df[col] = le.transform([val])

    # Fill missing values and reorder columns
    for feat in feature_names:
        if feat not in df.columns:
            df[feat] = 0

    df = df[feature_names]
    df.fillna(0, inplace=True)

    X = df.values.astype(float)
    return scaler.transform(X)


def train_all_models(X_train: np.ndarray, y_train: np.ndarray, X_test: np.ndarray, y_test: np.ndarray) -> dict:
    """Train all models and return evaluation results."""
    models = {
        "Logistic Regression": LogisticRegression(max_iter=1000, random_state=42, class_weight="balanced"),
        "Random Forest": RandomForestClassifier(n_estimators=100, random_state=42, class_weight="balanced"),
        "Gradient Boosting": GradientBoostingClassifier(n_estimators=100, random_state=42),
        "SVM": SVC(kernel="rbf", probability=True, random_state=42, class_weight="balanced"),
    }

    if XGBOOST_AVAILABLE:
        # Compute scale_pos_weight for imbalanced handling
        neg = (y_train == 0).sum()
        pos = (y_train == 1).sum()
        spw = neg / pos if pos > 0 else 1.0
        models["XGBoost"] = xgb.XGBClassifier(
            n_estimators=100, random_state=42,
            scale_pos_weight=spw, eval_metric="logloss",
            verbosity=0
        )

    results = {}
    trained_models = {}

    for name, model in models.items():
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)
        y_prob = model.predict_proba(X_test)[:, 1]

        metrics = {
            "accuracy": float(accuracy_score(y_test, y_pred)),
            "precision": float(precision_score(y_test, y_pred, zero_division=0)),
            "recall": float(recall_score(y_test, y_pred, zero_division=0)),
            "f1_score": float(f1_score(y_test, y_pred, zero_division=0)),
            "roc_auc": float(roc_auc_score(y_test, y_prob)),
            "confusion_matrix": confusion_matrix(y_test, y_pred).tolist(),
        }

        # ROC curve data
        fpr, tpr, _ = roc_curve(y_test, y_prob)
        metrics["roc_fpr"] = fpr.tolist()
        metrics["roc_tpr"] = tpr.tolist()

        results[name] = metrics
        trained_models[name] = model

    return results, trained_models


def get_feature_importance(model, model_name: str, feature_names: list) -> list:
    """Extract feature importance from the best model."""
    importance_scores = None

    if hasattr(model, "feature_importances_"):
        importance_scores = model.feature_importances_
    elif hasattr(model, "coef_"):
        importance_scores = np.abs(model.coef_[0])
    else:
        return []

    feature_importance = [
        {"feature": feat, "importance": float(imp)}
        for feat, imp in zip(feature_names, importance_scores)
    ]
    feature_importance.sort(key=lambda x: x["importance"], reverse=True)
    return feature_importance


def get_correlation_matrix(df: pd.DataFrame, feature_names: list) -> list:
    """Compute correlation matrix for numeric features."""
    numeric_df = df[feature_names].select_dtypes(include=[np.number])
    corr = numeric_df.corr()

    cells = []
    for i, row_feat in enumerate(corr.index):
        for j, col_feat in enumerate(corr.columns):
            cells.append({
                "x": str(row_feat),
                "y": str(col_feat),
                "value": round(float(corr.iloc[i, j]), 3)
            })
    return cells, list(corr.columns)


# Global state (in-memory for this process)
_model_state = {
    "trained": False,
    "best_model_name": None,
    "best_model": None,
    "all_metrics": None,
    "feature_names": None,
    "scaler": None,
    "encoders": None,
    "roc_data": None,
    "feature_importance": None,
    "correlation_cells": None,
    "correlation_features": None,
    "trained_at": None,
    "training_samples": None,
    "test_samples": None,
}


def train() -> dict:
    """Full training pipeline. Returns result dict."""
    global _model_state

    # Find dataset: check multiple paths relative to the script location
    import os
    script_dir = os.path.dirname(os.path.abspath(__file__))
    # Script is in artifacts/api-server/src/ml/, need to go to root (4 levels up)
    dataset_paths = [
        os.path.join(script_dir, "../../../../attached_assets/dataset_med.csv"),  # From ml dir to root
        os.path.join(script_dir, "../../../attached_assets/dataset_med.csv"),     # Alternative
        "attached_assets/dataset_med.csv",  # Fallback
    ]
    
    df = None
    for path in dataset_paths:
        abs_path = os.path.abspath(path)
        if os.path.exists(abs_path):
            print(f"Loading dataset from: {abs_path}")
            df = pd.read_csv(abs_path)
            break
    
    if df is None:
        raise RuntimeError(f"Dataset not found in: {[os.path.abspath(p) for p in dataset_paths]}")

    # Preprocess
    X, y, feature_names, scaler, encoders = preprocess_data(df)

    # Train/test split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # Apply SMOTE if imbalanced
    pos_ratio = y_train.mean()
    if pos_ratio < 0.4 or pos_ratio > 0.6:
        try:
            smote = SMOTE(random_state=42)
            X_train, y_train = smote.fit_resample(X_train, y_train)
        except Exception:
            pass

    # Train all models
    results, trained_models = train_all_models(X_train, y_train, X_test, y_test)

    # Pick best model by ROC-AUC
    best_name = max(results, key=lambda k: results[k]["roc_auc"])
    best_model = trained_models[best_name]

    # Feature importance
    feature_importance = get_feature_importance(best_model, best_name, feature_names)

    # ROC curve data for all models
    roc_data = [
        {
            "model_name": name,
            "auc": results[name]["roc_auc"],
            "points": [{"fpr": fpr, "tpr": tpr} for fpr, tpr in
                       zip(results[name]["roc_fpr"], results[name]["roc_tpr"])
                       ][:200]  # Downsample for API response size
        }
        for name in results
    ]

    # Correlation matrix on numeric features of raw df (before encoding)
    raw_numeric = df[["age", "bmi", "cholesterol_level"]].copy()
    raw_numeric["survived"] = df["survived"]
    corr_cells, corr_features = get_correlation_matrix(raw_numeric, list(raw_numeric.columns))

    # Build metrics list
    metrics_list = [
        {
            "model_name": name,
            "accuracy": round(results[name]["accuracy"], 4),
            "precision": round(results[name]["precision"], 4),
            "recall": round(results[name]["recall"], 4),
            "f1_score": round(results[name]["f1_score"], 4),
            "roc_auc": round(results[name]["roc_auc"], 4),
            "is_best": name == best_name,
        }
        for name in results
    ]

    # Save best model
    joblib.dump(best_model, MODEL_SAVE_PATH)
    metadata = {
        "best_model_name": best_name,
        "feature_names": feature_names,
        "trained_at": datetime.now().isoformat(),
    }
    with open(METADATA_SAVE_PATH, "w") as f:
        json.dump(metadata, f)

    # Update global state
    _model_state.update({
        "trained": True,
        "best_model_name": best_name,
        "best_model": best_model,
        "all_metrics": metrics_list,
        "feature_names": feature_names,
        "scaler": scaler,
        "encoders": encoders,
        "roc_data": roc_data,
        "feature_importance": feature_importance,
        "correlation_cells": corr_cells,
        "correlation_features": corr_features,
        "trained_at": datetime.now().isoformat(),
        "training_samples": len(X_train),
        "test_samples": len(X_test),
    })

    return {
        "success": True,
        "best_model": best_name,
        "metrics": metrics_list,
        "training_samples": len(X_train),
        "test_samples": len(X_test),
    }


def predict(patient_data: dict) -> dict:
    """Predict survival for a single patient."""
    global _model_state

    if not _model_state["trained"]:
        raise RuntimeError("Model not trained yet. Call /api/ml/train first.")

    X = preprocess_single_patient(
        patient_data,
        _model_state["feature_names"],
        _model_state["scaler"],
        _model_state["encoders"]
    )

    model = _model_state["best_model"]
    prob = float(model.predict_proba(X)[0][1])
    survived = prob >= 0.5

    if prob >= 0.75 or prob <= 0.25:
        confidence = "high"
    elif prob >= 0.60 or prob <= 0.40:
        confidence = "medium"
    else:
        confidence = "low"

    return {
        "survived": bool(survived),
        "survival_probability": round(prob, 4),
        "model_used": _model_state["best_model_name"],
        "confidence": confidence,
    }


def get_status() -> dict:
    return {
        "trained": _model_state["trained"],
        "best_model": _model_state["best_model_name"],
        "trained_at": _model_state["trained_at"],
    }


def get_metrics() -> dict:
    if not _model_state["trained"]:
        raise RuntimeError("Model not trained yet.")
    return {"metrics": _model_state["all_metrics"]}


def get_feature_importance_data() -> dict:
    if not _model_state["trained"]:
        raise RuntimeError("Model not trained yet.")
    return {
        "features": _model_state["feature_importance"],
        "model_name": _model_state["best_model_name"],
    }


def get_roc_curves() -> dict:
    if not _model_state["trained"]:
        raise RuntimeError("Model not trained yet.")
    return {"curves": _model_state["roc_data"]}


def get_correlation() -> dict:
    if not _model_state["trained"]:
        raise RuntimeError("Model not trained yet.")
    return {
        "cells": _model_state["correlation_cells"],
        "features": _model_state["correlation_features"],
    }


if __name__ == "__main__":
    print("Training models...")
    result = train(n_samples=3000)
    print(f"Best model: {result['best_model']}")
    for m in result["metrics"]:
        print(f"  {m['model_name']}: AUC={m['roc_auc']:.4f}, Acc={m['accuracy']:.4f}")

    print("\nPredicting for a sample patient...")
    sample = {
        "age": 65,
        "gender": "male",
        "cancer_stage": "Stage II",
        "family_history": "yes",
        "smoking_status": "former",
        "bmi": 27.5,
        "cholesterol_level": 210,
        "hypertension": "yes",
        "asthma": "no",
        "cirrhosis": "no",
        "other_cancer": "no",
        "treatment_type": "surgery",
        "diagnosis_date": "2022-03-15",
        "end_treatment_date": "2022-09-15",
    }
    prediction = predict(sample)
    print(f"Survived: {prediction['survived']}, Probability: {prediction['survival_probability']:.2%}")
