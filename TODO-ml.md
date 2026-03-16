# Fix ML Dependencies - Progress Tracker

Status: Plan approved.

**Steps:**
- [ ] 1. Edit pyproject.toml → stable deps (sklearn==1.5.1, imblearn==0.12.3, numpy==1.26.4, pandas==2.2.2, xgboost==2.1.1, joblib==1.4.2)
- [ ] 2. Install: `pip install -e .`
- [ ] 3. Kill backend terminals, run `npm run dev --workspace=artifacts/api-server`
- [ ] 4. Test `curl http://localhost:8080/api/ml/status`
- [ ] 5. Train `curl -X POST http://localhost:8080/api/ml/train`
- [ ] 6. Test frontend predict page
- [ ] 7. Update TODO marks
