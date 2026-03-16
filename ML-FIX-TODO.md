# ML Dependencies Fix

## Status
- [ ] 1. Update pyproject.toml with stable deps
- [ ] 2. pip install -e . (or uv sync)
- [ ] 3. Restart backend: npm run dev --workspace=artifacts/api-server
- [ ] 4. Test curl http://localhost:8080/api/ml/status
- [ ] 5. Train: curl -X POST http://localhost:8080/api/ml/train  
- [ ] 6. Test frontend predictions
