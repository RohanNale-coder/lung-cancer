import { motion } from "framer-motion";
import { useGetModelStatus, useGetModelMetrics } from "@workspace/api-client-react";
import { useAppTrainModels } from "@/hooks/use-app-queries";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Play, CheckCircle2, AlertCircle, BarChart, ServerCog } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { EmptyState } from "@/components/EmptyState";

export default function Dashboard() {
  const { data: status, isLoading: isStatusLoading } = useGetModelStatus();
  const isTrained = status?.trained;

  const { data: metricsData, isLoading: isMetricsLoading } = useGetModelMetrics({
    query: { enabled: !!isTrained, retry: false }
  });

  const trainMutation = useAppTrainModels();
  const { toast } = useToast();

  const handleTrain = async () => {
    try {
      await trainMutation.mutateAsync({});
      toast({
        title: "Models Trained Successfully",
        description: "The machine learning pipeline has completed training.",
      });
    } catch (error: any) {
      toast({
        title: "Training Failed",
        description: error.message || "An unexpected error occurred during training.",
        variant: "destructive"
      });
    }
  };

  const isLoading = isStatusLoading || (isTrained && isMetricsLoading);

  return (
    <div className="space-y-8 pb-12">
      {/* Hero Header */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-end justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground">Dashboard</h1>
          <p className="mt-2 text-lg text-muted-foreground max-w-2xl">
            Manage your lung cancer survival prediction models. Train the pipeline to enable predictions and view comparative metrics.
          </p>
        </div>
        <Button 
          size="lg" 
          onClick={handleTrain} 
          disabled={trainMutation.isPending}
          className="rounded-xl shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all font-semibold"
        >
          {trainMutation.isPending ? (
            <ServerCog className="w-5 h-5 mr-2 animate-spin" />
          ) : (
            <Play className="w-5 h-5 mr-2" />
          )}
          {trainMutation.isPending ? "Training Pipeline..." : "Train All Models"}
        </Button>
      </motion.div>

      {/* Content Area */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-pulse">
          <div className="h-32 bg-card border border-border rounded-2xl"></div>
          <div className="md:col-span-2 h-32 bg-card border border-border rounded-2xl"></div>
          <div className="md:col-span-3 h-96 bg-card border border-border rounded-2xl"></div>
        </div>
      ) : !isTrained ? (
        <EmptyState 
          title="Pipeline Not Initialized" 
          description="The machine learning models have not been trained yet. You must run the training pipeline before making any predictions or viewing analytics."
          action={
            <Button onClick={handleTrain} disabled={trainMutation.isPending} size="lg" className="rounded-xl">
               {trainMutation.isPending ? "Training..." : "Initialize & Train Models"}
            </Button>
          }
        />
      ) : (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="space-y-6"
        >
          {/* Status Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="p-6 rounded-2xl shadow-sm bg-gradient-to-br from-emerald-50 to-white border-emerald-100 dark:from-emerald-950/20 dark:to-card dark:border-emerald-900/50">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-medium text-emerald-800 dark:text-emerald-400">System Status</p>
                  <h3 className="text-2xl font-bold text-emerald-950 dark:text-emerald-100">Active & Ready</h3>
                </div>
              </div>
            </Card>

            <Card className="p-6 rounded-2xl shadow-sm lg:col-span-2 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5 text-primary">
                <BarChart className="w-32 h-32" />
              </div>
              <div className="relative z-10">
                <p className="text-sm font-medium text-muted-foreground mb-1">Recommended Best Model</p>
                <div className="flex items-center gap-3">
                  <h3 className="text-2xl font-bold text-foreground">
                    {status?.best_model || "N/A"}
                  </h3>
                  <Badge variant="secondary" className="bg-primary/10 text-primary border-0 font-bold">
                    Selected for Predictions
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Last trained: {status?.trained_at ? new Date(status.trained_at).toLocaleString() : "Recently"}
                </p>
              </div>
            </Card>
          </div>

          {/* Metrics Table */}
          <Card className="rounded-2xl shadow-sm overflow-hidden border border-border">
            <div className="p-6 border-b border-border bg-slate-50/50">
              <h3 className="text-lg font-bold text-foreground">Model Comparison</h3>
              <p className="text-sm text-muted-foreground">Performance metrics across all evaluated algorithms on the test set.</p>
            </div>
            <div className="p-0">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="font-semibold py-4 px-6">Algorithm</TableHead>
                    <TableHead className="font-semibold text-right">Accuracy</TableHead>
                    <TableHead className="font-semibold text-right">Precision</TableHead>
                    <TableHead className="font-semibold text-right">Recall</TableHead>
                    <TableHead className="font-semibold text-right">F1 Score</TableHead>
                    <TableHead className="font-semibold text-right px-6">ROC-AUC</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {metricsData?.metrics.map((metric) => (
                    <TableRow key={metric.model_name} className={metric.is_best ? "bg-primary/5 hover:bg-primary/10" : ""}>
                      <TableCell className="py-4 px-6 font-medium">
                        <div className="flex items-center gap-2">
                          {metric.model_name}
                          {metric.is_best && (
                            <Badge className="bg-primary text-primary-foreground border-0 text-[10px] uppercase tracking-wider px-1.5 py-0">Best</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{(metric.accuracy * 100).toFixed(1)}%</TableCell>
                      <TableCell className="text-right">{(metric.precision * 100).toFixed(1)}%</TableCell>
                      <TableCell className="text-right">{(metric.recall * 100).toFixed(1)}%</TableCell>
                      <TableCell className="text-right">{(metric.f1_score * 100).toFixed(1)}%</TableCell>
                      <TableCell className="text-right px-6 font-semibold">{(metric.roc_auc * 100).toFixed(1)}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
