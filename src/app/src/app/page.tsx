"use client";

import { useState } from "react";

const systems = [
  "Perception",
  "Knowledge",
  "Reasoning",
  "Analysis",
  "Challenge",
  "Coordination",
  "Decision Support"
];

export default function CortexAI() {
  const [active, setActive] = useState("Workspace");

  return (
    <main className="min-h-screen bg-[#f8faf9] text-[#17211f] flex">

      {/* SIDEBAR */}
      <aside className="w-64 bg-white border-r border-gray-100 p-7">

        <div className="mb-16">
          <h1 className="text-2xl font-bold tracking-widest">
            CORTEX<span className="text-emerald-600">.</span>
          </h1>
          <p className="text-[9px] tracking-[4px] text-gray-400 mt-2">
            PROPERTY INTELLIGENCE
          </p>
        </div>

        <p className="text-[10px] tracking-widest text-gray-400 mb-5">
          MAIN MENU
        </p>

        {[
          "Workspace",
          "Discover",
          "Properties",
          "Portfolio",
          "Projects",
          "Documents",
          "Investigations"
        ].map((item) => (

          <button
            key={item}
            onClick={() => setActive(item)}
            className={`w-full text-left p-3 mb-2 rounded-lg text-sm transition ${
              active === item
                ? "bg-emerald-50 text-emerald-700 font-semibold"
                : "text-gray-500 hover:bg-gray-50"
            }`}
          >
            {item}
          </button>

        ))}

        <div className="absolute bottom-8 text-xs text-gray-400">
          CORTEX AI · NEW ZEALAND
        </div>

      </aside>

      {/* MAIN INTERIOR */}
      <section className="flex-1 p-10">

        <header className="flex justify-between items-center mb-12">

          <div>
            <p className="text-emerald-600 text-xs tracking-widest">
              CORTEX / {active.toUpperCase()}
            </p>

            <h2 className="text-4xl font-semibold tracking-tight mt-3">
              Intelligence Workspace
            </h2>

            <p className="text-gray-400 text-sm mt-2">
              Your property intelligence operating system.
            </p>
          </div>

          <div className="border border-gray-200 rounded-full px-5 py-3 text-xs text-emerald-700">
            ● SYSTEM READY
          </div>

        </header>

        {/* CENTRAL INTELLIGENCE */}
        <div className="h-[370px] bg-white border border-gray-100 rounded-3xl flex flex-col items-center justify-center relative overflow-hidden">

          <div className="absolute w-96 h-96 bg-emerald-100/30 rounded-full blur-3xl" />

          <div className="relative w-40 h-40 rounded-full bg-gradient-to-br from-white via-gray-200 to-gray-400 shadow-2xl border border-gray-300 flex items-center justify-center">

            <div className="w-32 h-32 rounded-full border border-white/80 flex items-center justify-center">

              <span className="text-6xl text-gray-500">
                ◈
              </span>

            </div>

          </div>

          <h3 className="relative text-lg font-semibold mt-8">
            CORTEX INTELLIGENCE
          </h3>

          <p className="relative text-xs text-gray-400 mt-2">
            Awaiting your instruction
          </p>

        </div>

        {/* SEVEN SYSTEMS */}
        <div className="mt-10">

          <div className="flex justify-between items-center mb-5">
            <h3 className="font-semibold text-sm">
              Intelligence Architecture
            </h3>

            <span className="text-xs text-gray-400">
              Seven Intelligence Layers
            </span>
          </div>

          <div className="grid grid-cols-4 gap-4">

            {systems.map((system, index) => (

              <button
                key={system}
                className="bg-white border border-gray-100 hover:border-emerald-300 rounded-2xl p-6 text-left transition hover:shadow-sm"
              >

                <span className="text-emerald-600 text-xl">
                  0{index + 1}
                </span>

                <h4 className="font-semibold text-sm mt-4">
                  {system}
                </h4>

                <p className="text-xs text-gray-400 mt-2">
                  Cortex intelligence system
                </p>

              </button>

            ))}

          </div>

        </div>

      </section>

    </main>
  );
}
