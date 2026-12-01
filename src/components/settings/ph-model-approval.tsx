"use client"

import { useEffect, useId, useState } from "react"

export interface PhNotice {
  audience: "clients" | "lawyers"
  model: string
  publishedAt: string
  effectiveAfter: string
  active: boolean
}

interface Props {
  audience: PhNotice["audience"]
  model: string
  notice?: PhNotice
  disabled: boolean
  publish: (effectiveAfter: string) => void
  activate: (publishedAt: string) => void
  remove: (publishedAt: string) => void
}

export function PhModelApproval({ audience, model, notice, disabled, publish, activate, remove }: Props) {
  const inputId = useId()
  const [editing, setEditing] = useState(false)
  const [time, setTime] = useState("")
  const [now, setNow] = useState(Date.now)
  const label = `${model} for PH ${audience}`
  useEffect(() => {
    if (!editing && (!notice || notice.active)) return
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(tick)
  }, [editing, notice])

  if (notice) {
    const earliest = new Date(notice.effectiveAfter)
    return <div className="space-y-1">
      <p>{notice.active ? "Active" : "Advance notice published"}</p>
      <p className="text-xs">Published {new Date(notice.publishedAt).toLocaleString()}. Earliest activation {earliest.toLocaleString()}.</p>
      {!notice.active && <button type="button" className="underline" disabled={disabled || now < earliest.getTime()}
        onClick={() => { if (window.confirm(`Enable ${label} now? Case information may be sent to DeepSeek in China.`)) activate(notice.publishedAt) }}>Enable</button>}
      <button type="button" className="ml-2 underline" disabled={disabled}
        onClick={() => { if (window.confirm(`Withdraw the notice and keep ${label} off?`)) { remove(notice.publishedAt); setEditing(false); setTime("") } }}>
        {notice.active ? "Disable" : "Withdraw notice"}
      </button>
    </div>
  }
  if (!editing) return <button type="button" className="underline" aria-label={`Publish advance notice for ${label}`}
    disabled={disabled} onClick={() => setEditing(true)}>Publish advance notice</button>

  return <form className="space-y-2" onSubmit={(event) => {
    event.preventDefault()
    const effective = new Date(time)
    if (!Number.isFinite(effective.getTime()) || effective.getTime() <= Date.now()) return
    if (window.confirm(`Confirm the processing contract with DeepSeek has been signed and publish the advance notice to PH ${audience}. ${model} stays off until you enable it separately.`)) {
      publish(effective.toISOString())
    }
  }}>
    <label htmlFor={inputId}>Earliest activation (your local time)</label>
    <input id={inputId} type="datetime-local" required value={time} onChange={(event) => setTime(event.target.value)} />
    <button type="submit" className="underline" disabled={disabled || !(new Date(time).getTime() > now)}>Confirm contract and publish</button>
    <button type="button" className="ml-2 underline" onClick={() => setEditing(false)}>Cancel</button>
  </form>
}
