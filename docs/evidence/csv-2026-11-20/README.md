# Data workbench verification

The workbench profiled, analyzed and exported two UTF-8 synthetic ledgers on November 20, 2026. The benchmark used Chrome 157 on Windows 11 with a Ryzen 9 7940HS and 31 GiB of reported RAM. Each ledger had four columns, 100,000 distinct IDs and a constant amount of 1.25, so the expected totals and repeat counts were known before processing.

| Chrome run | Source | Profile | Numeric and key checks | Cleaned export |
| --- | --- | ---: | ---: | ---: |
| Development | 1,000,000 records · 119,000,033 bytes | 2.9 s | 5.7 s | 7.2 s |
| Production build | 2,000,000 records · 238,000,033 bytes | 6.4 s | 10.2 s | 14.4 s |

Both runs canceled the first scan and completed on retry. The production run found 1,900,000 repeat entries and an exact 2,500,000 total. The output measured 254,888,958 bytes. The check compared the output size, header and first and last source lines against expected values. Chrome streamed the result to an origin-private file handle supplied in place of the system picker. Each run observed zero external requests and zero requests with a body. [One-million-record result](benchmark-1000000.json) · [Two-million-record result](benchmark-2000000.json)

These timings are single runs on one computer. The configured input limit is 250 MiB, 2,000,000 records plus a header, and 128 columns. Peak memory, broader browser and hardware coverage, and operational time savings are unmeasured.

## Interface review

The rendered screens show the built-in fictional example in the production app. The desktop view is 1440 pixels wide in light theme and the narrow view is 390 pixels wide in dark theme. The mobile browser test checked keyboard focus and horizontal scrolling in the table region. Axe checked the populated workbench in both themes. The design pass drew on Impeccable's product layout, state feedback and responsive review guidance. [Desktop screenshot](workbench-desktop.png) · [Narrow screenshot](workbench-mobile.png) · [Impeccable guidance](https://impeccable.style/)

## Reproduce

Build the app and serve the preview on port 4173. From the project root, run:

```sh
node scripts/benchmark-csv.mjs http://127.0.0.1:4173/ 2000000
```

Use `1000000` in the last argument for the smaller file. The script generates and hashes the synthetic CSV in a temporary folder, exercises the app in a disposable Chrome context, and prints only the measurements and checks.
