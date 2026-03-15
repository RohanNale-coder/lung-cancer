import { useQueryClient } from "@tanstack/react-query";
import { useTrainModels, getGetModelStatusQueryKey, getGetModelMetricsQueryKey, getGetFeatureImportanceQueryKey, getGetRocCurvesQueryKey, getGetCorrelationDataQueryKey } from "@workspace/api-client-react";

export function useAppTrainModels() {
  const queryClient = useQueryClient();
  
  return useTrainModels({
    mutation: {
      onSuccess: () => {
        // Invalidate all ML queries when models are retrained
        queryClient.invalidateQueries({ queryKey: getGetModelStatusQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetModelMetricsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetFeatureImportanceQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRocCurvesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetCorrelationDataQueryKey() });
      }
    }
  });
}
