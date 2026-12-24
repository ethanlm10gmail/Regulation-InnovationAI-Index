# AI Regulation-Innovation Index

**Who is Going to Win the AI Race… Safely?** A composite index of national strategies for AI innovation and regulation, covering 50 countries and the European Union.

- **Website:** https://ethanlm10gmail.github.io/Regulation-InnovationAI-Index/
- **Research paper:** [Who is Going to Win the AI Race… Safely? A Composite Index of National Strategies for AI Innovation and Regulation](https://drive.google.com/file/d/1nIRahZnAhZ3Wa0u9wgwQVEjfYMkblm7G/view?usp=sharing)

Ethan McCarthy, Laidlaw Research Scholar, Trinity College Dublin. Carried out as part of the Laidlaw Undergraduate Leadership and Research Programme.

## The index

Each entity is scored from 0 to 10 on twelve sub-indicators, grouped into two pillars worth 50 points each:

| Regulation pillar | Innovation pillar |
| --- | --- |
| 1. Legislative status | 7. Public investment |
| 2. Risk-based classification | 8. Talent and skills |
| 3. Enforcement architecture | 9. Innovation-enabling regulation |
| 4. Transparency and accountability | 10. Private investment and firm formation |
| 5. Data governance | 11. Research output |
| 6. Prohibited practices | 12. Compute and infrastructure |

The composite adds the two pillars to a score out of 100. The full method, including the scoring rubric, scaling of continuous indicators and treatment of missing data, is set out on the website’s Methodology page and in the research paper. All scores are provisional and reflect laws and data as of December 2026.

## Data

| File | Contents |
| --- | --- |
| `data/laidlaw-index-scores.csv` | Every entity’s twelve sub-indicator scores, pillar scores and composite |
| `data/laidlaw-index-evidence.csv` | The evidence log: raw value, justification, source and access date for each score, with low-confidence flags |
| `data/scores.json`, `data/evidence.json` | The same data in the form the website reads |

Evidence was gathered with AI assistance; every score was reviewed and assigned by the author against the published rubric.

## Suggested citation

McCarthy, Ethan. *AI Regulation-Innovation Index*. Laidlaw Undergraduate Leadership and Research Programme, Trinity College Dublin, 2026.

## About this repository

A static website in plain HTML, CSS and JavaScript (with D3), with no build step. To preview it locally, run `python3 -m http.server 8000` in this folder and open http://localhost:8000. The data files are generated from the author’s scoring workbook by `tools/export_data.py`.
