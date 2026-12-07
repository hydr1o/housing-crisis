"""Markup helpers for index.html figures, used while writing spreads. Not part of the build."""
def fig(id, no, kind, title, sub, source, data, method, reading, legend='', chart=None, extra_cls='', sub_id=None):
    charts = chart or [f'chart-{id}']
    ch = ''.join(f'\n            <div class="chart" id="{c}"></div>' for c in charts)
    sid = f' id="{sub_id}"' if sub_id else ''
    leg = f'\n            <div class="legend" aria-hidden="true">{legend}</div>' if legend else ''
    return f'''<figure class="viz{(' ' + extra_cls) if extra_cls else ''}" id="fig-{id}" data-gaze="fig-{id}">
            <figcaption>
              <span class="viz-no">Figure {no}, {kind}</span>
              <p class="fig-title">{title}</p>
              <p class="fig-sub"{sid}>{sub}</p>
            </figcaption>{leg}{ch}
            <p class="fig-source">Source: {source}</p>
            <div class="notes" data-for="fig-{id}">
              <div class="tabs" role="tablist" aria-label="Figure {no} notes">
                <button role="tab" data-tab="data">Data</button><button role="tab" data-tab="method">Method</button><button role="tab" data-tab="reading">Reading</button>
              </div>
              <div class="tabpanel" role="tabpanel" data-tab="data">{data}</div>
              <div class="tabpanel" role="tabpanel" data-tab="method" hidden>{method}</div>
              <div class="tabpanel" role="tabpanel" data-tab="reading" hidden>{reading}</div>
            </div>
          </figure>'''
def key(cls, label, kind='block'): return f'<span><i class="key-{kind} {cls}"></i>{label}</span>'
