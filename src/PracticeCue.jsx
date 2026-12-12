import React from 'react';

// Authored steps take priority. Preserve punctuation and musical abbreviations in older prose cues.
export function PracticeCue({cue}) {
  if (!cue) return null;
  const steps=Array.isArray(cue) ? cue : cue.trim().split(/(?<=[.!?])\s+(?=[A-Z])/);
  return <ul className="practice-steps">{steps.map((step,i)=><li key={i}>{step}</li>)}</ul>;
}
