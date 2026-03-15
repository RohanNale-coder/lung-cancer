import { motion } from "framer-motion";
import { useGetModelStatus, useGetRocCurves, useGetFeatureImportance, useGetCorrelationData } from "@workspace/api-client-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/EmptyState";
import { AlertCircle } from "lucide-react";
import { 
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
  BarChart, Bar
} from "recharts";
import React from "react";

const COLORS = ['#0ea5e9', '#f43f5e', '#8b5cf6', '#10b981', '#f59e0b'];

export default function Analytics() {
  const { data: status, isLoading: isStatusLoading } = useGetModelStatus();
  const isTrained = !!status?.trained;

  const { data: rocData } = useGetRocCurves({ query: { enabled: isTrained, retry: false } });
  const { data: featureData } = useGetFeatureImportance({ query: { enabled: isTrained, retry: false } });
  const { data: correlationData } = useGetCorrelationData({ query: { enabled: isTrained, retry: false } });

  if (isStatusLoading) {
    return <div className="animate-pulse h-96 bg-card rounded-2xl"></div>;
  }

  if (!isTrained) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Model Analytics</h1>
          <p className="mt-2 text-lg text-muted-foreground">Deep dive into model performance and feature interactions.</p>
        </div>
        <EmptyState 
          title="Data Unavailable" 
          description="Analytics are only available after training the machine learning pipeline."
          icon={<AlertCircle className="w-8 h-8" />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl md:text-4xl font-bold text-foreground">Model Analytics</h1>
        <p className="mt-2 text-lg text-muted-foreground max-w-2xl">
          Visual analysis of model performance, predictive feature weightings, and dataset correlations.
        </p>
      </div>

      <Tabs defaultValue="roc" className="w-full">
        <TabsList className="grid grid-cols-3 mb-8 bg-card border border-border p-1 rounded-xl h-auto">
          <TabsTrigger value="roc" className="rounded-lg py-3 data-[state=active]:bg-primary/10 data-[state=active]:text-primary font-semibold">ROC Curves</TabsTrigger>
          <TabsTrigger value="features" className="rounded-lg py-3 data-[state=active]:bg-primary/10 data-[state=active]:text-primary font-semibold">Feature Importance</TabsTrigger>
          <TabsTrigger value="correlation" className="rounded-lg py-3 data-[state=active]:bg-primary/10 data-[state=active]:text-primary font-semibold">Data Correlation</TabsTrigger>
        </TabsList>

        <TabsContent value="roc" asChild>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Card className="p-6 md:p-8 rounded-2xl shadow-sm border-border">
              <div className="mb-6">
                <h3 className="text-xl font-bold">Receiver Operating Characteristic (ROC)</h3>
                <p className="text-sm text-muted-foreground">Illustrates the diagnostic ability of our binary classifier systems as its discrimination threshold is varied.</p>
              </div>
              <div className="h-[500px] w-full">
                {rocData ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" dataKey="fpr" name="False Positive Rate" domain={[0, 1]} tickCount={11} />
                      <YAxis type="number" dataKey="tpr" name="True Positive Rate" domain={[0, 1]} tickCount={11} />
                      <RechartsTooltip cursor={{ strokeDasharray: '3 3' }} />
                      <Legend />
                      {rocData.curves.map((curve, index) => (
                        <Scatter 
                          key={curve.model_name} 
                          name={`${curve.model_name} (AUC: ${curve.auc.toFixed(2)})`} 
                          data={curve.points} 
                          fill={COLORS[index % COLORS.length]} 
                          line 
                          lineType="monotone"
                          shape="circle" 
                        />
                      ))}
                      {/* Random guess line */}
                      <Scatter name="Random Guess" data={[{fpr:0, tpr:0}, {fpr:1, tpr:1}]} fill="#94a3b8" line strokeDasharray="5 5" shape="hidden" />
                    </ScatterChart>
                  </ResponsiveContainer>
                ) : <div className="h-full flex items-center justify-center text-muted-foreground">Loading chart...</div>}
              </div>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="features" asChild>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
             <Card className="p-6 md:p-8 rounded-2xl shadow-sm border-border">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold">Feature Importance</h3>
                  <p className="text-sm text-muted-foreground">Relative weight of each feature utilized by the best performing model ({featureData?.model_name}).</p>
                </div>
              </div>
              <div className="h-[600px] w-full">
                {featureData ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={featureData.features} margin={{ top: 20, right: 30, left: 60, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                      <XAxis type="number" hide />
                      <YAxis dataKey="feature" type="category" width={120} tick={{fontSize: 12, fill: '#64748b'}} />
                      <RechartsTooltip formatter={(value: number) => value.toFixed(4)} cursor={{fill: '#f8fafc'}} />
                      <Bar dataKey="importance" fill="var(--color-primary)" radius={[0, 4, 4, 0]} barSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <div className="h-full flex items-center justify-center text-muted-foreground">Loading chart...</div>}
              </div>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="correlation" asChild>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
             <Card className="p-6 md:p-8 rounded-2xl shadow-sm border-border overflow-hidden">
              <div className="mb-6">
                <h3 className="text-xl font-bold">Data Correlation Matrix</h3>
                <p className="text-sm text-muted-foreground">Pearson correlation coefficients between numerical variables.</p>
              </div>
              
              {correlationData ? (
                <div className="overflow-x-auto pb-4">
                  <div 
                    className="inline-grid gap-[2px] p-4 bg-slate-50/50 rounded-xl" 
                    style={{ gridTemplateColumns: `max-content repeat(${correlationData.features.length}, minmax(44px, 1fr))` }}
                  >
                    <div className="h-14"></div>
                    {correlationData.features.map(f => (
                      <div key={f} className="h-14 flex items-end justify-center px-1">
                        <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap -rotate-45 origin-bottom-left block w-full text-center">
                          {f.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                    
                    {correlationData.features.map(row => (
                      <React.Fragment key={row}>
                        <div className="flex items-center justify-end pr-4 text-[11px] font-bold text-slate-600 capitalize">
                          {row.replace('_', ' ')}
                        </div>
                        {correlationData.features.map(col => {
                          // Find cell safely
                          const cell = correlationData.cells.find(c => (c.x === col && c.y === row) || (c.y === col && c.x === row));
                          const val = cell ? cell.value : (row === col ? 1 : 0);
                          const isPositive = val >= 0;
                          const alpha = Math.abs(val);
                          // Generate color: positive = teal, negative = rose
                          const bgColor = isPositive ? `rgba(13, 148, 136, ${alpha})` : `rgba(225, 29, 72, ${alpha})`;
                          
                          return (
                            <div 
                              key={`${row}-${col}`} 
                              className="w-full aspect-square rounded-sm flex items-center justify-center text-[10px] text-white/90 font-medium cursor-help transition-transform hover:scale-110 hover:z-10 hover:shadow-md"
                              style={{ backgroundColor: bgColor }}
                              title={`${row} x ${col}: ${val.toFixed(3)}`}
                            >
                              {Math.abs(val) > 0.2 ? val.toFixed(1) : ''}
                            </div>
                          )
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                  <div className="mt-6 flex items-center justify-center gap-4 text-xs font-medium text-slate-500">
                    <span className="flex items-center gap-2"><div className="w-4 h-4 rounded-sm bg-rose-600"></div> -1.0 (Inverse)</span>
                    <span className="flex items-center gap-2"><div className="w-4 h-4 rounded-sm bg-slate-200"></div> 0.0 (None)</span>
                    <span className="flex items-center gap-2"><div className="w-4 h-4 rounded-sm bg-teal-600"></div> +1.0 (Direct)</span>
                  </div>
                </div>
              ) : <div className="h-64 flex items-center justify-center text-muted-foreground">Loading matrix...</div>}
            </Card>
          </motion.div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
