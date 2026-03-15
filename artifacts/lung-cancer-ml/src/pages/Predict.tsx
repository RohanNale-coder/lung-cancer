import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useGetModelStatus, usePredictSurvival } from "@workspace/api-client-react";
import type { PredictionResult } from "@workspace/api-client-react/src/generated/api.schemas";

import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/EmptyState";
import { Stethoscope, ActivitySquare, AlertCircle, HeartPulse, ShieldAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const formSchema = z.object({
  age: z.coerce.number().min(0, "Age must be positive").max(120, "Age must be under 120"),
  gender: z.enum(["male", "female"]),
  country: z.string().optional(),
  diagnosis_date: z.string().optional(),
  cancer_stage: z.enum(["Stage I", "Stage II", "Stage III", "Stage IV"]),
  family_history: z.enum(["yes", "no"]),
  smoking_status: z.enum(["never", "former", "current"]),
  bmi: z.coerce.number().min(10, "Invalid BMI").max(60, "Invalid BMI"),
  cholesterol_level: z.coerce.number().min(50, "Invalid level").max(500, "Invalid level"),
  hypertension: z.enum(["yes", "no"]),
  asthma: z.enum(["yes", "no"]),
  cirrhosis: z.enum(["yes", "no"]),
  other_cancer: z.enum(["yes", "no"]),
  treatment_type: z.enum(["surgery", "chemotherapy", "radiation", "combined"]),
  end_treatment_date: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export default function Predict() {
  const { data: status, isLoading: isStatusLoading } = useGetModelStatus();
  const predictMutation = usePredictSurvival();
  const { toast } = useToast();
  
  const [result, setResult] = useState<PredictionResult | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      age: 65,
      bmi: 24,
      cholesterol_level: 200,
    }
  });

  const onSubmit = async (values: FormValues) => {
    try {
      const res = await predictMutation.mutateAsync({ data: values });
      setResult(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error: any) {
      toast({
        title: "Prediction Failed",
        description: error.message || "Could not process prediction.",
        variant: "destructive"
      });
    }
  };

  if (isStatusLoading) {
    return <div className="animate-pulse h-96 bg-card rounded-2xl"></div>;
  }

  if (!status?.trained) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Patient Prediction</h1>
          <p className="mt-2 text-lg text-muted-foreground">Run patient diagnostics through the active model.</p>
        </div>
        <EmptyState 
          title="Models Not Ready" 
          description="You cannot run predictions because the ML pipeline has not been trained yet. Please visit the dashboard."
          icon={<AlertCircle className="w-8 h-8" />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl md:text-4xl font-bold text-foreground">Patient Prediction</h1>
        <p className="mt-2 text-lg text-muted-foreground max-w-2xl">
          Enter clinical data to generate a survival probability estimate using the active <strong>{status.best_model}</strong> model.
        </p>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="mb-8"
          >
            <Card className={`overflow-hidden border-2 shadow-xl ${
              result.survived 
                ? "border-emerald-500/50 shadow-emerald-500/10 bg-gradient-to-br from-emerald-50 to-white" 
                : "border-rose-500/50 shadow-rose-500/10 bg-gradient-to-br from-rose-50 to-white"
            }`}>
              <div className="p-8 md:p-10 flex flex-col md:flex-row items-center gap-8">
                <div className={`w-24 h-24 rounded-full flex items-center justify-center shrink-0 ${
                  result.survived ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-600"
                }`}>
                  {result.survived ? <HeartPulse className="w-12 h-12" /> : <ShieldAlert className="w-12 h-12" />}
                </div>
                
                <div className="flex-1 text-center md:text-left">
                  <p className={`text-sm font-bold tracking-wider uppercase mb-1 ${
                    result.survived ? "text-emerald-700" : "text-rose-700"
                  }`}>
                    Prediction Result
                  </p>
                  <h2 className={`text-4xl md:text-5xl font-extrabold mb-4 ${
                    result.survived ? "text-emerald-950" : "text-rose-950"
                  }`}>
                    {result.survived ? "Favorable Prognosis" : "High Risk"}
                  </h2>
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
                    <div className="px-4 py-2 rounded-xl bg-white/60 border border-black/5 shadow-sm">
                      <span className="text-muted-foreground text-sm mr-2">Survival Probability:</span>
                      <span className="font-bold text-lg">{(result.survival_probability * 100).toFixed(1)}%</span>
                    </div>
                    <div className="px-4 py-2 rounded-xl bg-white/60 border border-black/5 shadow-sm">
                      <span className="text-muted-foreground text-sm mr-2">Confidence:</span>
                      <span className="font-bold text-lg capitalize">{result.confidence}</span>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <Card className="rounded-2xl border-border shadow-sm p-6 md:p-8">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            
            <div className="space-y-6">
              <div className="flex items-center gap-2 border-b border-border pb-2">
                <Stethoscope className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-bold">Demographics & General</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <FormField control={form.control} name="age" render={({ field }) => (
                  <FormItem><FormLabel>Age</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="gender" render={({ field }) => (
                  <FormItem><FormLabel>Gender</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                      <SelectContent><SelectItem value="male">Male</SelectItem><SelectItem value="female">Female</SelectItem></SelectContent>
                    </Select>
                  <FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="bmi" render={({ field }) => (
                  <FormItem><FormLabel>BMI</FormLabel><FormControl><Input type="number" step="0.1" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex items-center gap-2 border-b border-border pb-2">
                <ActivitySquare className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-bold">Clinical Diagnosis</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <FormField control={form.control} name="cancer_stage" render={({ field }) => (
                  <FormItem><FormLabel>Cancer Stage</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="Stage I">Stage I</SelectItem>
                        <SelectItem value="Stage II">Stage II</SelectItem>
                        <SelectItem value="Stage III">Stage III</SelectItem>
                        <SelectItem value="Stage IV">Stage IV</SelectItem>
                      </SelectContent>
                    </Select>
                  <FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="treatment_type" render={({ field }) => (
                  <FormItem><FormLabel>Treatment Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="surgery">Surgery</SelectItem>
                        <SelectItem value="chemotherapy">Chemotherapy</SelectItem>
                        <SelectItem value="radiation">Radiation</SelectItem>
                        <SelectItem value="combined">Combined</SelectItem>
                      </SelectContent>
                    </Select>
                  <FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="smoking_status" render={({ field }) => (
                  <FormItem><FormLabel>Smoking Status</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="never">Never</SelectItem>
                        <SelectItem value="former">Former</SelectItem>
                        <SelectItem value="current">Current</SelectItem>
                      </SelectContent>
                    </Select>
                  <FormMessage /></FormItem>
                )} />
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex items-center gap-2 border-b border-border pb-2">
                <AlertCircle className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-bold">Comorbidities & History</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <FormField control={form.control} name="cholesterol_level" render={({ field }) => (
                  <FormItem><FormLabel>Cholesterol Level</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="family_history" render={({ field }) => (
                  <FormItem><FormLabel>Family History</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                      <SelectContent><SelectItem value="yes">Yes</SelectItem><SelectItem value="no">No</SelectItem></SelectContent>
                    </Select>
                  <FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="hypertension" render={({ field }) => (
                  <FormItem><FormLabel>Hypertension</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                      <SelectContent><SelectItem value="yes">Yes</SelectItem><SelectItem value="no">No</SelectItem></SelectContent>
                    </Select>
                  <FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="asthma" render={({ field }) => (
                  <FormItem><FormLabel>Asthma</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                      <SelectContent><SelectItem value="yes">Yes</SelectItem><SelectItem value="no">No</SelectItem></SelectContent>
                    </Select>
                  <FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="cirrhosis" render={({ field }) => (
                  <FormItem><FormLabel>Cirrhosis</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                      <SelectContent><SelectItem value="yes">Yes</SelectItem><SelectItem value="no">No</SelectItem></SelectContent>
                    </Select>
                  <FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="other_cancer" render={({ field }) => (
                  <FormItem><FormLabel>Other Cancer</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                      <SelectContent><SelectItem value="yes">Yes</SelectItem><SelectItem value="no">No</SelectItem></SelectContent>
                    </Select>
                  <FormMessage /></FormItem>
                )} />
              </div>
            </div>

            <div className="pt-4 border-t border-border flex justify-end">
              <Button 
                type="submit" 
                size="lg" 
                disabled={predictMutation.isPending}
                className="w-full md:w-auto min-w-[200px] rounded-xl text-lg font-semibold shadow-lg shadow-primary/20"
              >
                {predictMutation.isPending ? "Analyzing..." : "Generate Prediction"}
              </Button>
            </div>
          </form>
        </Form>
      </Card>
    </div>
  );
}
