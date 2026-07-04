"use client"

import { motion } from "framer-motion"
import Link from "next/link"
import { ArrowRight, Brain, Activity, Database, Shield, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

export default function LandingPage() {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
      },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: "spring" as const,
        stiffness: 100,
      },
    },
  }

  return (
    <div className="min-h-screen bg-background selection:bg-primary/30">
      {/* Navigation Bar */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Activity className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">AIPHA</span>
          </div>
          <nav className="hidden md:flex gap-6">
            <Link href="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Features</Link>
            <Link href="#architecture" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Architecture</Link>
          </nav>
          <div className="flex items-center gap-4">
            <Link href="/chat">
              <Button>Launch App <ArrowRight className="ml-2 h-4 w-4" /></Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 pt-20 pb-16">
        {/* Hero Section */}
        <motion.section 
          className="mx-auto flex max-w-[980px] flex-col items-center gap-4 text-center py-20"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <div className="inline-flex items-center rounded-full border bg-muted/50 px-3 py-1 text-sm font-medium">
            <span className="flex h-2 w-2 rounded-full bg-primary mr-2 animate-pulse"></span>
            Phase 8 UI Engine Active
          </div>
          <h1 className="text-5xl font-extrabold tracking-tight sm:text-6xl md:text-7xl lg:text-8xl">
            Intelligent Health <br className="hidden sm:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-teal-400">
              Assistance, Evolved.
            </span>
          </h1>
          <p className="max-w-[700px] text-lg text-muted-foreground sm:text-xl mt-4">
            A highly-modular, multi-agent AI system designed to provide grounded medical information, analyze documents, and diagnose itself.
          </p>
          <div className="flex gap-4 mt-8">
            <Link href="/chat">
              <Button size="lg" className="rounded-full px-8">
                Start Chatting
              </Button>
            </Link>
            <Link href="/workflow">
              <Button size="lg" variant="outline" className="rounded-full px-8">
                View Workflow
              </Button>
            </Link>
          </div>
        </motion.section>

        {/* Features Grid */}
        <motion.section 
          id="features"
          className="py-20"
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
        >
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl mb-4">Powerful Capabilities</h2>
            <p className="text-muted-foreground max-w-[600px] mx-auto">
              Our LangGraph-powered architecture enables dynamic routing to specialized agents.
            </p>
          </div>
          
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { title: "Specialized Agents", desc: "Dedicated agents for Document QA, Drug Info, Nutrition, and Mental Health.", icon: Brain },
              { title: "Hybrid Search RAG", desc: "Combining ChromaDB Vector Search and BM25 for maximum retrieval accuracy.", icon: Database },
              { title: "Real-time Diagnostics", desc: "Built-in tools to monitor system health, database latency, and agent performance.", icon: Activity },
              { title: "Clinical Calculations", desc: "Instant calculations for BMI, BMR, BSA, and ideal body weight.", icon: Zap },
              { title: "Privacy First", desc: "All medical document parsing and vectorization happens within the secure local environment.", icon: Shield },
              { title: "Dynamic Workflows", desc: "LangGraph orchestration dynamically determines when to use tools or retrieve knowledge.", icon: ArrowRight },
            ].map((feature, i) => (
              <motion.div key={i} variants={itemVariants}>
                <Card className="h-full border-muted/50 bg-card hover:border-primary/50 hover:shadow-md transition-all duration-300">
                  <CardContent className="p-6">
                    <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <feature.icon className="h-6 w-6" />
                    </div>
                    <h3 className="mb-2 text-xl font-bold">{feature.title}</h3>
                    <p className="text-muted-foreground">{feature.desc}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </motion.section>
      </main>

      {/* Footer */}
      <footer className="border-t py-8 bg-muted/20">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>AI-Powered Health Assistant • Phase 8 Implementation</p>
          <p className="mt-2 text-xs">For demonstration and educational purposes only. Not a substitute for professional medical advice.</p>
        </div>
      </footer>
    </div>
  )
}
