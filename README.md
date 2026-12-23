# crimsonazul.github.io

My portfolio: **https://crimsonazul.github.io**

Plain HTML, CSS and JavaScript, with no framework and no build step. GitHub Pages serves the files as they are.

## What you can try

| Demo | What runs behind it |
|---|---|
| Loss surface | SGD, Momentum, Adam and random search racing on a WebGL2 surface |
| Ask my CV | BM25 search over my CV and READMEs, with citations and a refusal threshold |
| Tax calculator | A port of `fiscal.py` from [dar-en-clair](https://github.com/CrimsonAzul/dar-en-clair) |
| Break the driver | A toy car-following simulator, random search and an evolution strategy. The chart next to it uses the real results of [adversarial-av-testing](https://github.com/CrimsonAzul/adversarial-av-testing) |
| Federated learning | The Dirichlet split from [FederatedLearning-NonIID](https://github.com/CrimsonAzul/FederatedLearning-NonIID) and the accuracy curves of its real runs |
| Windows programs | The Wi-Fi score and the fan safety floor, with the same formulas as the C# code |
| Terminal | Press the backtick key |

## Change something

- `js/cv.js`: the facts the search box and the terminal quote, and the skill links
- `index.html`: the text of the page
- `style.css`: the colours are the tokens at the top, and the canvases read the same ones
- `data/results.json`: the numbers behind the charts
- `js/core.js`: the logic of every demo, with no page code in it

## Run it

```bash
python -m http.server 8000          # then open http://localhost:8000
node --test tests/core.test.mjs     # tests of the logic
```

Fonts: Computer Modern Unicode and IBM Plex Sans, both under the SIL Open Font License (see `fonts/`).
