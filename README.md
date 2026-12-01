# kushpandey.com

Personal website of Kushagra Pandey: a single page (About, Research, Experience, Publications) plus a CV page. Built with
[Jekyll](https://jekyllrb.com/) and deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## Run it locally

Requires Ruby 3.2 (see `.ruby-version`) and ImageMagick.

```bash
bundle install
bundle exec jekyll serve --livereload
```

The site is then at <http://127.0.0.1:4000/>. Changes to `_config.yml` need a restart.

## Where things live

| What                                  | File                                        |
| ------------------------------------- | ------------------------------------------- |
| Bio, role line, availability note     | `_pages/about.md`                           |
| Research statement and the four areas | `_data/research.yml`                        |
| Internship timeline                   | `_data/experience.yml`                      |
| Publications                          | `_bibliography/papers.bib`                  |
| Patents                               | `_data/patents.yml`                         |
| CV (PDF shown on `/cv/`)              | `assets/pdf/CV.pdf`                         |
| Page structure                        | `_layouts/base.liquid`, `home.liquid`       |
| One publication card                  | `_layouts/bib.liquid`                       |
| Styles and behaviour                  | `assets/css/site.scss`, `assets/js/site.js` |

Each entry in `papers.bib` can carry a few extra fields, described at the top of that file: `abbr`, `category`, `topic`,
`selected`, `award`, `equal`, `pdf`, `code` and `website`.

## Credits

The build setup started from the [al-folio](https://github.com/alshedivat/al-folio) Jekyll theme (MIT licence, see
`LICENSE`). Company marks in the timeline are from [Simple Icons](https://simpleicons.org/).
