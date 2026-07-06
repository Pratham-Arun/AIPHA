/**
 * TypingIndicator — AI Pipeline Visualization
 *
 * Instead of just bouncing dots, shows simulated pipeline steps to give
 * users insight into what the AI is doing. Steps cycle on a timer since
 * the backend doesn't stream progress events yet.
 */

"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, Loader2 } from "lucide-react";

const PIPELINE_STEPS = [
  { label: "Analyzing your question...", duration: 2000 },
  { label: "Detecting intent...", duration: 1500 },
  { label: "Selecting specialist agent...", duration: 1500 },
  { label: "Searching medical knowledge...", duration: 3000 },
  { label: "Generating response...", duration: 4000 },
  { label: "Formatting response...", duration: 2000 },
];

export function TypingIndicator() {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    let currentStep = 0;
    let timeout: ReturnType<typeof setTimeout>;

    const advanceStep = () => {
      currentStep++;
      if (currentStep < PIPELINE_STEPS.length) {
        setStepIndex(currentStep);
        timeout = setTimeout(advanceStep, PIPELINE_STEPS[currentStep].duration);
      }
      // Stay on the last step once all are exhausted
    };

    timeout = setTimeout(advanceStep, PIPELINE_STEPS[0].duration);

    return () => clearTimeout(timeout);
  }, []);

  const currentStep = PIPELINE_STEPS[stepIndex];

  return (
    <div className="flex w-full mt-4 space-x-3 max-w-3xl mx-auto px-4">
      <div className="flex-shrink-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Activity className="h-5 w-5" />
        </div>
      </div>
      <div className="flex-1">
        <div className="flex flex-col gap-2 rounded-2xl rounded-tl-none bg-muted px-4 py-3 text-sm">
          <AnimatePresence mode="wait">
            <motion.div
              key={stepIndex}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-2 text-muted-foreground"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
              <span>{currentStep.label}</span>
            </motion.div>
          </AnimatePresence>

          {/* Step progress dots */}
          <div className="flex items-center gap-1 pt-1">
            {PIPELINE_STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1 rounded-full transition-all duration-300 ${
                  i <= stepIndex
                    ? "w-4 bg-primary/60"
                    : "w-1.5 bg-muted-foreground/20"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
