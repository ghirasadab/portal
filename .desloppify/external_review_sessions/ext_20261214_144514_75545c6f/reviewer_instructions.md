# External Blind Review Session

Session id: ext_20261214_144514_75545c6f
Session token: c7deee04bf19b9e82db6cbc28a823ac3
Blind packet: /home/user/w/portal/.desloppify/review_packet_blind.json
Template output: /home/user/w/portal/.desloppify/external_review_sessions/ext_20261214_144514_75545c6f/review_result.template.json
Claude launch prompt: /home/user/w/portal/.desloppify/external_review_sessions/ext_20261214_144514_75545c6f/claude_launch_prompt.md
Expected reviewer output: /home/user/w/portal/.desloppify/external_review_sessions/ext_20261214_144514_75545c6f/review_result.json

Happy path:
1. Open the Claude launch prompt file and paste it into a context-isolated subagent task.
2. Reviewer writes JSON output to the expected reviewer output path.
3. Submit with the printed --external-submit command.

Reviewer output requirements:
1. Return JSON with top-level keys: session, assessments, issues.
2. session.id must be `ext_20261214_144514_75545c6f`.
3. session.token must be `c7deee04bf19b9e82db6cbc28a823ac3`.
4. Include issues with required schema fields (dimension/identifier/summary/related_files/evidence/suggestion/confidence).
5. Use the blind packet only (no score targets or prior context).
