import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Brain, Pill, Salad, HeartPulse, MessageSquare, Search, Wrench, Calculator, FileText } from "lucide-react"

export function AgentPanel() {
  const agents = [
    { id: "document_qa", name: "Document QA", icon: Brain, desc: "Answers grounded in retrieved documents", color: "bg-blue-500/10 text-blue-500" },
    { id: "drug_info", name: "Drug Information", icon: Pill, desc: "Dosage, side effects, interactions", color: "bg-purple-500/10 text-purple-500" },
    { id: "nutrition", name: "Nutrition", icon: Salad, desc: "Diet, vitamins, meal plans", color: "bg-green-500/10 text-green-500" },
    { id: "mental_health", name: "Mental Health", icon: HeartPulse, desc: "Stress, anxiety, sleep (educational)", color: "bg-rose-500/10 text-rose-500" },
    { id: "general_health", name: "General Health", icon: MessageSquare, desc: "Greetings, general wellness", color: "bg-primary/10 text-primary" },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Specialised Agents</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {agents.map(a => (
          <div key={a.id} className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors">
            <div className={`p-2 rounded-lg ${a.color} shrink-0`}>
              <a.icon className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-semibold text-sm">{a.name}</h4>
              <p className="text-xs text-muted-foreground">{a.desc}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export function ToolPanel() {
  const tools = [
    { id: "knowledge_retrieval", name: "Hybrid Search", icon: Search, desc: "Vector + BM25 document retrieval" },
    { id: "calculator", name: "Medical Calculator", icon: Calculator, desc: "BMI, BMR, BSA, Ideal Weight" },
    { id: "document_analysis", name: "Document Analysis", icon: FileText, desc: "Extraction and summarisation" },
    { id: "system_status", name: "System Diagnostics", icon: Activity, desc: "Health checks for all services" },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Available Tools</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {tools.map(t => (
          <div key={t.id} className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 shrink-0">
              <t.icon className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-semibold text-sm">{t.name}</h4>
              <p className="text-xs text-muted-foreground">{t.desc}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
// Hack to fix missing Activity import
import { Activity } from "lucide-react"
