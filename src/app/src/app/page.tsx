"use client";

import { useRef, useState } from "react";

export default function CortexAI() {
  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const [chatOpen, setChatOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<string[]>([]);

  const dragging = useRef(false);
  const lastPosition = useRef({ x: 0, y: 0 });

  function startRotation(e: React.PointerEvent<HTMLDivElement>) {
    dragging.current = true;
    lastPosition.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function rotateBrain(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging.current) return;

    const dx = e.clientX - lastPosition.current.x;
    const dy = e.clientY - lastPosition.current.y;

    lastPosition.current = { x: e.clientX, y: e.clientY };

    setRotation((previous) => ({
      x: Math.max(-65, Math.min(65, previous.x - dy * 0.5)),
      y: previous.y + dx * 0.7
    }));
  }

  function stopRotation() {
    dragging.current = false;
  }

  function sendMessage(e: React.FormEvent) {
    e.preventDefault();

    if (!message.trim()) return;

    setMessages((previous) => [...previous, message.trim()]);
    setMessage("");
  }

  return (
    <main className="min-h-screen bg-white text-[#18283e]">

      {/* TOP BAR */}
      <header className="h-20 px-8 border-b border-blue-100 flex items-center justify-between">

        <div>
          <h1 className="text-xl font-semibold tracking-[0.18em]">
            CORTEX AI
          </h1>
          <p className="text-[9px] tracking-[0.25em] text-blue-400">
            PROPERTY INTELLIGENCE
          </p>
        </div>

        <div className="text-xs text-blue-500">
          INTELLIGENCE SPACE
        </div>

      </header>

      {/* MAIN EXPERIENCE */}
      <section className="min-h-[calc(100vh-80px)] flex flex-col items-center justify-center px-5 py-10">

        {!chatOpen ? (

          <>
            <div className="text-center mb-8">
              <p className="text-xs tracking-[0.3em] text-blue-500">
                CORTEX CENTRAL INTELLIGENCE
              </p>

              <h2 className="text-3xl font-light mt-3">
                Enter your intelligence space
              </h2>

              <p className="text-sm text-slate-400 mt-3">
                Drag to explore Cortex in 360 degrees.
              </p>
            </div>

            {/* 360 BRAIN */}
            <div
              className="relative w-full max-w-[600px] h-[440px] flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
              style={{ perspective: "1000px", touchAction: "none" }}
              onPointerDown={startRotation}
              onPointerMove={rotateBrain}
              onPointerUp={stopRotation}
              onPointerCancel={stopRotation}
              onLostPointerCapture={stopRotation}
              onDoubleClick={() => setRotation({ x: 0, y: 0 })}
            >

              {/* ORBIT */}
              <div
                className="absolute w-[340px] h-[340px] rounded-full border border-blue-200/70"
                style={{
                  transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
                  transition: dragging.current ? "none" : "transform 0.1s"
                }}
              />

              <div
                className="absolute w-[410px] h-[230px] rounded-[50%] border border-blue-100"
                style={{
                  transform: `rotateX(${65 + rotation.x}deg) rotateY(${rotation.y}deg)`
                }}
              />

              {/* CENTRAL BRAIN */}
              <div
                className="relative w-[230px] h-[230px] rounded-full flex items-center justify-center"
                style={{
                  transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
                  transformStyle: "preserve-3d",
                  background:
                    "radial-gradient(circle at 32% 25%, #ffffff 0%, #e8f3ff 35%, #a9c8e9 72%, #719dca 100%)",
                  boxShadow:
                    "inset -15px -20px 35px #477eaf35, 0 0 60px #8bb9e955"
                }}
              >

                {/* BRAIN STRUCTURE */}
                <div className="absolute inset-5 rounded-full border border-white/80" />

                <div className="absolute w-36 h-36 rounded-full border border-blue-300/60" />

                <div className="absolute w-24 h-32 rounded-[45%] border border-white/90 rotate-45" />

                <div className="absolute w-24 h-32 rounded-[45%] border border-blue-300/70 -rotate-45" />

                <div className="absolute w-2 h-2 bg-white rounded-full shadow-[0_0_20px_8px_#ffffff]" />

              </div>

              {/* ORBIT POINTS */}
              <div
                className="absolute w-3 h-3 rounded-full bg-blue-400 shadow-[0_0_18px_5px_#93c5fd]"
                style={{
                  transform: `translate(175px, -90px) rotateY(${rotation.y}deg)`
                }}
              />

            </div>

            <button
              onClick={() => setChatOpen(true)}
              className="mt-4 px-10 py-4 bg-[#2766a5] hover:bg-[#174d84] text-white rounded-full text-sm tracking-wide transition"
            >
              Open Cortex Chat →
            </button>

            <p className="text-[10px] text-slate-400 mt-5">
              DRAG TO ROTATE · DOUBLE CLICK TO RESET
            </p>
          </>

        ) : (

          /* OPEN CHAT */
          <div className="w-full max-w-3xl min-h-[650px] border border-blue-100 rounded-3xl flex flex-col bg-white shadow-sm">

            <div className="p-6 border-b border-blue-100 flex justify-between items-center">

              <div>
                <p className="text-xs text-blue-500 tracking-widest">
                  CORTEX INTELLIGENCE
                </p>

                <h2 className="text-xl font-medium mt-1">
                  Open Chat
                </h2>
              </div>

              <button
                onClick={() => setChatOpen(false)}
                className="text-sm text-blue-500 hover:text-blue-800"
              >
                ← Back to brain
              </button>

            </div>

            <div className="flex-1 p-7 space-y-5">

              <div className="flex gap-4 items-start">
                <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center">
                  C
                </div>

                <div>
                  <p className="font-medium text-sm">Cortex AI</p>
                  <p className="text-sm text-slate-500 mt-2">
                    Welcome to Cortex. Your intelligence workspace is ready.
                    What would you like to investigate?
                  </p>
                </div>
              </div>

              {messages.map((item, index) => (
                <div key={index} className="flex justify-end">
                  <div className="bg-blue-600 text-white rounded-2xl px-5 py-3 max-w-[80%] text-sm">
                    {item}
                  </div>
                </div>
              ))}

            </div>

            <form
              onSubmit={sendMessage}
              className="p-5 border-t border-blue-100 flex gap-3"
            >

              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ask Cortex anything about property..."
                className="flex-1 outline-none text-sm px-4"
              />

              <button
                type="submit"
                className="bg-blue-600 text-white rounded-xl px-6 py-3 text-sm"
              >
                Send
              </button>

            </form>

          </div>

        )}

      </section>

    </main>
  );
}
