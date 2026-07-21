'use client'

import React from 'react'

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-[#020617] text-slate-100 p-6 md:p-10">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-6 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Dashboard Principal</h1>
          <p className="text-slate-400 mt-1">Visión general del asistente IA</p>
        </div>
        <div className="flex items-center gap-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-4 py-2 rounded-full text-sm font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          Agente Activo
        </div>
      </div>

      {/* Grid de Tarjetas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <p className="text-sm font-medium text-slate-400">Conversaciones activas</p>
          <p className="text-4xl font-bold text-white mt-2">24</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <p className="text-sm font-medium text-slate-400">Leads generados</p>
          <p className="text-4xl font-bold text-emerald-400 mt-2">87</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <p className="text-sm font-medium text-slate-400">Citas programadas</p>
          <p className="text-4xl font-bold text-white mt-2">12</p>
        </div>
      </div>
    </main>
  )
}