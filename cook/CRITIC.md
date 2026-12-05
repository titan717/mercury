# Critic protocol

A fresh subagent per round. It receives ONLY: paths to images/recordings under cook/rounds/NN/<section>/,
API transcripts and test output text files, the section list, and the rubric below. It must not read code,
cook/plan.md, decisions.md or agent notes.

Visual rubric (0-10 each, then a section score): composition, typography, color and light, detail, motion,
interaction feedback, copy, consistency (one identity across landing and app).
Backend rubric: correctness, security, failure modes, tests, observability, docs.
Reference bar: Linear, Vercel, Raycast, Arc, Resend, Cursor product UIs; award-level landing pages.
A 10 means the critic cannot name a weakest part worth fixing.
Output per section: score (one decimal), the single weakest part, three concrete fixes.
