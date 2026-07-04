"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { apiService } from "@/services/api"
import { CalculatorResult } from "@/types"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calculator, Activity, ArrowRight, Loader2 } from "lucide-react"

const schema = z.object({
  height_cm: z.coerce.number().min(50).max(300).optional(),
  weight_kg: z.coerce.number().min(2).max(500).optional(),
  age: z.coerce.number().min(1).max(120).optional(),
  gender: z.string().optional()
})

export default function CalculatorPage() {
  const [activeTab, setActiveTab] = useState("bmi")
  const [result, setResult] = useState<CalculatorResult | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      height_cm: 175,
      weight_kg: 70,
      age: 30,
      gender: "male"
    }
  })

  const onSubmit = async (values: z.infer<typeof schema>) => {
    setIsLoading(true)
    setResult(null)
    setError("")
    try {
      const data = await apiService.calculate({
        calculation: activeTab,
        ...values
      })
      setResult(data)
    } catch (error: any) {
      console.error("Calculation failed", error)
      const detail = error?.response?.data?.detail
      setError(detail || error?.message || "Calculation failed. Please check your inputs and try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const renderResult = () => {
    if (!result) return null

    return (
      <div className="mt-6 p-6 bg-muted/50 rounded-xl border border-primary/20">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Result</h3>
        <p className="text-xl font-medium whitespace-pre-wrap leading-relaxed">{result.formatted}</p>
      </div>
    )
  }

  const renderError = () => {
    if (!error) return null

    return (
      <div className="mt-6 p-4 bg-destructive/10 border border-destructive/20 rounded-xl">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    )
  }

  return (
    <div className="container max-w-4xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col gap-2 mb-8">
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <Calculator className="h-8 w-8 text-primary" />
          Medical Calculator
        </h1>
        <p className="text-muted-foreground">
          Quickly calculate clinical metrics like BMI, BMR, and BSA.
        </p>
      </div>

      <Card>
        <Tabs defaultValue="bmi" onValueChange={(v) => { setActiveTab(v); setResult(null); }}>
          <CardHeader className="pb-4">
            <TabsList className="grid grid-cols-2 md:grid-cols-5 h-auto md:h-10 gap-2 md:gap-0 bg-transparent">
              <TabsTrigger value="bmi" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary border md:border-r-0 md:rounded-r-none">BMI</TabsTrigger>
              <TabsTrigger value="bmr" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary border md:border-r-0 md:rounded-none">BMR</TabsTrigger>
              <TabsTrigger value="water_intake" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary border md:border-r-0 md:rounded-none">Water Intake</TabsTrigger>
              <TabsTrigger value="ideal_weight" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary border md:border-r-0 md:rounded-none">Ideal Weight</TabsTrigger>
              <TabsTrigger value="bsa" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary border md:rounded-l-none">BSA</TabsTrigger>
            </TabsList>
          </CardHeader>

          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Height — not needed for water_intake */}
                  {activeTab !== "water_intake" && (
                    <FormField
                      control={form.control}
                      name="height_cm"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Height (cm)</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {/* Weight — not needed for ideal_weight */}
                  {activeTab !== "ideal_weight" && (
                    <FormField
                      control={form.control}
                      name="weight_kg"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Weight (kg)</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {/* Age — only BMR needs it */}
                  {activeTab === "bmr" && (
                    <FormField
                      control={form.control}
                      name="age"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Age (years)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              {...field}
                              value={field.value || ''}
                              onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {/* Gender — BMR and ideal_weight need it */}
                  {(activeTab === "bmr" || activeTab === "ideal_weight") && (
                    <FormField
                      control={form.control}
                      name="gender"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Biological Sex</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ''}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select sex" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="male">Male</SelectItem>
                              <SelectItem value="female">Female</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>

                <div className="flex justify-end pt-4 border-t">
                  <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">
                    {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Activity className="w-4 h-4 mr-2" />}
                    Calculate
                  </Button>
                </div>
              </form>
            </Form>

            {renderError()}
            {renderResult()}
          </CardContent>
        </Tabs>
      </Card>
      
      <div className="mt-8 text-center text-xs text-muted-foreground px-4">
        Disclaimer: This tool is for educational and informational purposes only. Do not use these results for clinical decision making without consulting a qualified medical professional.
      </div>
    </div>
  )
}
