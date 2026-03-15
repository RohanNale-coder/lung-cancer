"""
ML Server Bridge - reads a command from argv, runs the ML pipeline, outputs JSON.
State is persisted to disk between calls using joblib and JSON files.
"""
import sys
import json
import os

# Add parent dir to path
sys.path.insert(0, os.path.dirname(__file__))

from lung_cancer_ml import (
    train, predict, get_status, get_metrics,
    get_feature_importance_data, get_roc_curves, get_correlation,
    _model_state, MODEL_SAVE_PATH, METADATA_SAVE_PATH
)
import joblib


def load_state_from_disk():
    """Attempt to load previously trained model state from disk."""
    global _model_state
    if os.path.exists(MODEL_SAVE_PATH) and os.path.exists(METADATA_SAVE_PATH):
        try:
            with open(METADATA_SAVE_PATH, "r") as f:
                metadata = json.load(f)

            model = joblib.load(MODEL_SAVE_PATH)

            # We need the scaler/encoders too - stored alongside
            scaler_path = MODEL_SAVE_PATH.replace("best_model.joblib", "scaler.joblib")
            encoders_path = MODEL_SAVE_PATH.replace("best_model.joblib", "encoders.joblib")
            aux_path = MODEL_SAVE_PATH.replace("best_model.joblib", "aux_data.json")

            if not (os.path.exists(scaler_path) and os.path.exists(encoders_path)):
                return False

            scaler = joblib.load(scaler_path)
            encoders = joblib.load(encoders_path)

            aux_data = {}
            if os.path.exists(aux_path):
                with open(aux_path, "r") as f:
                    aux_data = json.load(f)

            _model_state.update({
                "trained": True,
                "best_model_name": metadata.get("best_model_name"),
                "best_model": model,
                "feature_names": metadata.get("feature_names", []),
                "scaler": scaler,
                "encoders": encoders,
                "trained_at": metadata.get("trained_at"),
                "all_metrics": aux_data.get("metrics"),
                "roc_data": aux_data.get("roc_data"),
                "feature_importance": aux_data.get("feature_importance"),
                "correlation_cells": aux_data.get("correlation_cells"),
                "correlation_features": aux_data.get("correlation_features"),
                "training_samples": aux_data.get("training_samples"),
                "test_samples": aux_data.get("test_samples"),
            })
            return True
        except Exception as e:
            return False
    return False


def save_extra_state():
    """Save scaler, encoders, and auxiliary data to disk after training."""
    scaler_path = MODEL_SAVE_PATH.replace("best_model.joblib", "scaler.joblib")
    encoders_path = MODEL_SAVE_PATH.replace("best_model.joblib", "encoders.joblib")
    aux_path = MODEL_SAVE_PATH.replace("best_model.joblib", "aux_data.json")

    joblib.dump(_model_state["scaler"], scaler_path)
    joblib.dump(_model_state["encoders"], encoders_path)

    aux_data = {
        "metrics": _model_state["all_metrics"],
        "roc_data": _model_state["roc_data"],
        "feature_importance": _model_state["feature_importance"],
        "correlation_cells": _model_state["correlation_cells"],
        "correlation_features": _model_state["correlation_features"],
        "training_samples": _model_state["training_samples"],
        "test_samples": _model_state["test_samples"],
    }
    with open(aux_path, "w") as f:
        json.dump(aux_data, f)


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No command provided"}))
        sys.exit(1)

    command = sys.argv[1]

    # Load state from disk if not already trained
    if not _model_state["trained"]:
        load_state_from_disk()

    try:
        if command == "train":
            result = train(n_samples=5000)
            # Save extra state to disk
            save_extra_state()
            print(json.dumps(result))

        elif command == "predict":
            raw = sys.stdin.read().strip()
            patient_data = json.loads(raw) if raw else {}
            result = predict(patient_data)
            print(json.dumps(result))

        elif command == "status":
            result = get_status()
            print(json.dumps(result))

        elif command == "metrics":
            result = get_metrics()
            print(json.dumps(result))

        elif command == "feature-importance":
            result = get_feature_importance_data()
            print(json.dumps(result))

        elif command == "roc-curves":
            result = get_roc_curves()
            print(json.dumps(result))

        elif command == "correlation":
            result = get_correlation()
            print(json.dumps(result))

        else:
            print(json.dumps({"error": f"Unknown command: {command}"}))
            sys.exit(1)

    except RuntimeError as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(2)
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
