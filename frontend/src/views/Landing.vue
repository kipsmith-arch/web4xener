<template>
  <div class="landing-page">
    <a
      class="skip"
      href="#hero"
    >Skip to main content</a>

    <header role="banner">
      <nav
        class="top"
        aria-label="Primary"
      >
        <div class="wrap row">
          <span class="logo">
            <img
              class="mark"
              src="@/assets/logo.svg"
              alt=""
              width="28"
              height="28"
            >
            <span class="name">xener</span>
          </span>
          <span class="links">
            <a href="#hero">hero</a>
            <a href="#schematic">schematic</a>
            <a href="#graph">graph</a>
            <a href="#box">box</a>
            <a href="#how">how</a>
            <a href="#cite">cite</a>
          </span>
          <span class="spacer" />
          <span class="nav-right">
            <router-link
              to="/try"
              class="try-link"
              data-testid="nav-try"
              aria-label="Try — open the lab dashboard and start a task"
            >
              Try <span
                class="arrow"
                aria-hidden="true"
              >&rarr;</span>
            </router-link>
          </span>
        </div>
      </nav>
    </header>

    <main>
      <!-- ============== HERO ============== -->
      <section
        id="hero"
        tabindex="-1"
      >
        <div class="wrap">
          <div class="eyebrow">
            #hero &nbsp; / &nbsp; cross-species single-cell annotation &nbsp; / &nbsp; bgi-research
          </div>
          <h1>Xener</h1>
          <p class="tag">
            Cross-species single-cell cell-type annotation, grounded in a knowledge graph.
          </p>
          <p class="tagline-secondary">
            Xenologous Evidence-based Network Resolver. Single-cell cell-type annotation
            grounded in cross-species homology, not in a black-box embedding.
          </p>

          <!-- ===== 4 pipeline step cards (asymmetric, no CTA per D-L09) ===== -->
          <div class="pipeline">
            <!-- card 1: init (tall) -->
            <article
              class="step s1"
              aria-label="Step 01 init, completed (schematic)"
            >
              <div class="head">
                <span class="title">step 01 &middot; init</span>
                <span class="meta">~</span>
                <span
                  class="pill done"
                  role="status"
                  aria-label="done, status indicator green"
                ><span class="dot" />done</span>
              </div>
              <div
                class="body"
                aria-hidden="true"
              >
                <div class="cmd">
                  <span class="prompt">$</span>xener init
                </div>
                <div class="out">
                  <span class="k">load</span>     <span class="n">.h5ad + .fasta</span><br>
                  <span class="k">build</span>    <span class="n">data_info.yaml</span><br>
                  <span class="k">cluster</span>  <span class="n">leiden &middot; neighbors</span><br>
                  <span class="k">project</span>  <span class="n">umap &middot; 2-D</span><br>
                  <span class="ok">ok</span> <span class="meta">data_info.yaml written</span>
                </div>
              </div>
              <div class="foot">
                <span>init</span>
                <span>~</span>
              </div>
            </article>

            <!-- card 2: markers -->
            <article
              class="step s2"
              aria-label="Step 02 markers, completed (schematic)"
            >
              <div class="head">
                <span class="title">step 02 &middot; markers</span>
                <span class="meta">top_n=30</span>
                <span
                  class="pill done"
                  role="status"
                  aria-label="done, status indicator green"
                ><span class="dot" />done</span>
              </div>
              <div
                class="body"
                aria-hidden="true"
              >
                <div class="cmd">
                  <span class="prompt">$</span>xener markers
                </div>
                <div class="out">
                  <span class="k">rank</span>   <span class="n">per cluster</span><br>
                  <span class="k">keep</span>   <span class="n">top_n=30</span><br>
                  <span class="ok">ok</span> <span class="meta">markers.csv written</span>
                </div>
              </div>
              <div class="foot">
                <span>markers</span>
                <span>~</span>
              </div>
            </article>

            <!-- card 3: weights · homolo (running) -->
            <article
              class="step s3"
              aria-label="Step 03 weights and homolo, running (schematic)"
            >
              <div class="head">
                <span class="title">step 03 &middot; weights &middot; homolo</span>
                <span class="meta">~</span>
                <span
                  class="pill run"
                  role="status"
                  aria-label="running, status indicator amber, pulsing"
                ><span class="dot" />running</span>
              </div>
              <div
                class="body"
                aria-hidden="true"
              >
                <div class="cmd">
                  <span class="prompt">$</span>xener weights --homolo
                </div>
                <div class="out">
                  <span class="k">gene</span>     <span class="n">&rarr; homologs</span><br>
                  <span class="k">weight</span>   <span class="w">= decay_factor^0.7</span><br>
                  <span class="k">progress</span> <span class="cursor">&#9612;</span>
                </div>
              </div>
              <div class="foot">
                <span>weights &middot; homolo</span>
                <span>~</span>
              </div>
            </article>

            <!-- card 4: annotation (queued) -->
            <article
              class="step s4"
              aria-label="Step 04 annotation, queued (schematic)"
            >
              <div class="head">
                <span class="title">step 04 &middot; annotation</span>
                <span class="meta">mode: path</span>
                <span
                  class="pill queue"
                  role="status"
                  aria-label="queued, status indicator muted"
                ><span class="dot" />queued</span>
              </div>
              <div
                class="body"
                aria-hidden="true"
              >
                <div class="cmd">
                  <span class="prompt">$</span>xener annotation --mode path
                </div>
                <div class="out">
                  <span class="k">resolve</span>  <span class="n">cluster &rarr; celltype</span><br>
                  <span class="k">weight</span>   <span class="n">&ge; 0.6</span><br>
                  <span class="k">queued</span>   <span class="n">awaiting step 3</span>
                </div>
              </div>
              <div class="foot">
                <span>annotation</span>
                <span>~</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- ============== #schematic ============== -->
      <section id="schematic">
        <div class="wrap">
          <div class="sec-head">
            <span class="num">01</span>
            <h2>What a result looks like.</h2>
            <span class="desc">Schematic. Not a real result.</span>
          </div>
          <div class="result-grid">
            <div class="umap-card">
              <div class="head">
                <span>schematic &middot; cluster_1..cluster_6</span>
                <span>UMAP_1 vs UMAP_2</span>
              </div>
              <!-- hand-built UMAP scatter, ~110 dots across 6 abstract clusters -->
              <svg
                viewBox="0 0 600 420"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-label="Schematic UMAP scatter, 6 illustrative clusters, no real data"
              >
                <defs>
                  <pattern
                    id="grid"
                    width="40"
                    height="40"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 40 0 L 0 0 0 40"
                      fill="none"
                      stroke="var(--grid-line)"
                      stroke-width="1"
                    />
                  </pattern>
                </defs>
                <rect
                  width="600"
                  height="420"
                  fill="var(--bg-elev)"
                />
                <rect
                  width="600"
                  height="420"
                  fill="url(#grid)"
                />
                <!-- axes -->
                <line
                  x1="40"
                  y1="380"
                  x2="580"
                  y2="380"
                  stroke="var(--border-strong)"
                  stroke-width="1"
                />
                <line
                  x1="40"
                  y1="20"
                  x2="40"
                  y2="380"
                  stroke="var(--border-strong)"
                  stroke-width="1"
                />
                <text
                  x="44"
                  y="396"
                  font-family="ui-monospace, monospace"
                  font-size="10"
                  fill="var(--text-mute)"
                >UMAP_1</text>
                <text
                  x="556"
                  y="32"
                  font-family="ui-monospace, monospace"
                  font-size="10"
                  fill="var(--text-mute)"
                >UMAP_2</text>

                <!-- cluster 1  (red) -->
                <g
                  class="cluster-1"
                  fill-opacity="0.85"
                >
                  <title>cluster_1, the largest cluster</title>
                  <circle
                    cx="180"
                    cy="200"
                    r="3.2"
                  /><circle
                    cx="195"
                    cy="210"
                    r="3.2"
                  /><circle
                    cx="210"
                    cy="195"
                    r="3.2"
                  /><circle
                    cx="170"
                    cy="215"
                    r="3.2"
                  /><circle
                    cx="225"
                    cy="205"
                    r="3.2"
                  /><circle
                    cx="240"
                    cy="220"
                    r="3.2"
                  /><circle
                    cx="155"
                    cy="195"
                    r="3.2"
                  /><circle
                    cx="200"
                    cy="230"
                    r="3.2"
                  /><circle
                    cx="215"
                    cy="175"
                    r="3.2"
                  /><circle
                    cx="185"
                    cy="185"
                    r="3.2"
                  /><circle
                    cx="230"
                    cy="240"
                    r="3.2"
                  /><circle
                    cx="165"
                    cy="235"
                    r="3.2"
                  /><circle
                    cx="250"
                    cy="200"
                    r="3.2"
                  /><circle
                    cx="190"
                    cy="245"
                    r="3.2"
                  /><circle
                    cx="175"
                    cy="170"
                    r="3.2"
                  /><circle
                    cx="220"
                    cy="160"
                    r="3.2"
                  /><circle
                    cx="205"
                    cy="260"
                    r="3.2"
                  /><circle
                    cx="265"
                    cy="195"
                    r="3.2"
                  /><circle
                    cx="150"
                    cy="220"
                    r="3.2"
                  /><circle
                    cx="195"
                    cy="155"
                    r="3.2"
                  /><circle
                    cx="240"
                    cy="170"
                    r="3.2"
                  />
                </g>
                <!-- cluster 2  (blue) -->
                <g
                  class="cluster-2"
                  fill-opacity="0.85"
                >
                  <title>cluster_2</title>
                  <circle
                    cx="360"
                    cy="120"
                    r="3.2"
                  /><circle
                    cx="375"
                    cy="135"
                    r="3.2"
                  /><circle
                    cx="390"
                    cy="115"
                    r="3.2"
                  /><circle
                    cx="345"
                    cy="135"
                    r="3.2"
                  /><circle
                    cx="380"
                    cy="150"
                    r="3.2"
                  /><circle
                    cx="405"
                    cy="130"
                    r="3.2"
                  /><circle
                    cx="365"
                    cy="105"
                    r="3.2"
                  /><circle
                    cx="395"
                    cy="160"
                    r="3.2"
                  /><circle
                    cx="420"
                    cy="140"
                    r="3.2"
                  /><circle
                    cx="350"
                    cy="115"
                    r="3.2"
                  /><circle
                    cx="415"
                    cy="115"
                    r="3.2"
                  /><circle
                    cx="380"
                    cy="95"
                    r="3.2"
                  /><circle
                    cx="430"
                    cy="125"
                    r="3.2"
                  /><circle
                    cx="355"
                    cy="155"
                    r="3.2"
                  /><circle
                    cx="405"
                    cy="100"
                    r="3.2"
                  />
                </g>
                <!-- cluster 3  (teal-green) -->
                <g
                  class="cluster-3"
                  fill-opacity="0.9"
                >
                  <title>cluster_3</title>
                  <circle
                    cx="90"
                    cy="80"
                    r="3.2"
                  /><circle
                    cx="110"
                    cy="70"
                    r="3.2"
                  /><circle
                    cx="125"
                    cy="90"
                    r="3.2"
                  /><circle
                    cx="100"
                    cy="100"
                    r="3.2"
                  /><circle
                    cx="135"
                    cy="75"
                    r="3.2"
                  /><circle
                    cx="115"
                    cy="115"
                    r="3.2"
                  /><circle
                    cx="145"
                    cy="95"
                    r="3.2"
                  /><circle
                    cx="80"
                    cy="95"
                    r="3.2"
                  /><circle
                    cx="130"
                    cy="115"
                    r="3.2"
                  /><circle
                    cx="155"
                    cy="80"
                    r="3.2"
                  />
                </g>
                <!-- cluster 4  (orange) -->
                <g
                  class="cluster-4"
                  fill-opacity="0.9"
                >
                  <title>cluster_4</title>
                  <circle
                    cx="500"
                    cy="250"
                    r="3.2"
                  /><circle
                    cx="515"
                    cy="265"
                    r="3.2"
                  /><circle
                    cx="530"
                    cy="245"
                    r="3.2"
                  /><circle
                    cx="485"
                    cy="265"
                    r="3.2"
                  /><circle
                    cx="520"
                    cy="280"
                    r="3.2"
                  /><circle
                    cx="545"
                    cy="260"
                    r="3.2"
                  /><circle
                    cx="510"
                    cy="295"
                    r="3.2"
                  /><circle
                    cx="535"
                    cy="290"
                    r="3.2"
                  /><circle
                    cx="495"
                    cy="295"
                    r="3.2"
                  /><circle
                    cx="525"
                    cy="310"
                    r="3.2"
                  /><circle
                    cx="555"
                    cy="280"
                    r="3.2"
                  /><circle
                    cx="475"
                    cy="280"
                    r="3.2"
                  /><circle
                    cx="500"
                    cy="320"
                    r="3.2"
                  /><circle
                    cx="545"
                    cy="310"
                    r="3.2"
                  />
                </g>
                <!-- cluster 5  (ochre) -->
                <g
                  class="cluster-5"
                  fill-opacity="0.9"
                >
                  <title>cluster_5</title>
                  <circle
                    cx="320"
                    cy="320"
                    r="3.2"
                  /><circle
                    cx="335"
                    cy="335"
                    r="3.2"
                  /><circle
                    cx="350"
                    cy="315"
                    r="3.2"
                  /><circle
                    cx="305"
                    cy="335"
                    r="3.2"
                  /><circle
                    cx="340"
                    cy="350"
                    r="3.2"
                  /><circle
                    cx="365"
                    cy="325"
                    r="3.2"
                  /><circle
                    cx="315"
                    cy="360"
                    r="3.2"
                  /><circle
                    cx="355"
                    cy="365"
                    r="3.2"
                  /><circle
                    cx="380"
                    cy="340"
                    r="3.2"
                  /><circle
                    cx="295"
                    cy="320"
                    r="3.2"
                  /><circle
                    cx="335"
                    cy="375"
                    r="3.2"
                  />
                </g>
                <!-- cluster 6  (dark teal) -->
                <g
                  class="cluster-6"
                  fill-opacity="0.95"
                >
                  <title>cluster_6</title>
                  <circle
                    cx="450"
                    cy="60"
                    r="3.2"
                  /><circle
                    cx="465"
                    cy="75"
                    r="3.2"
                  /><circle
                    cx="480"
                    cy="55"
                    r="3.2"
                  /><circle
                    cx="435"
                    cy="75"
                    r="3.2"
                  /><circle
                    cx="470"
                    cy="90"
                    r="3.2"
                  /><circle
                    cx="495"
                    cy="70"
                    r="3.2"
                  /><circle
                    cx="455"
                    cy="45"
                    r="3.2"
                  /><circle
                    cx="490"
                    cy="95"
                    r="3.2"
                  /><circle
                    cx="510"
                    cy="80"
                    r="3.2"
                  />
                </g>
                <!-- low-confidence dots: var(--text-mute) at 0.5 opacity, never a palette color -->
                <g
                  fill="var(--text-mute)"
                  fill-opacity="0.5"
                >
                  <title>low-confidence dots, not assigned to a cluster</title>
                  <circle
                    cx="280"
                    cy="80"
                    r="2.6"
                  /><circle
                    cx="295"
                    cy="60"
                    r="2.6"
                  /><circle
                    cx="265"
                    cy="65"
                    r="2.6"
                  /><circle
                    cx="310"
                    cy="75"
                    r="2.6"
                  />
                  <circle
                    cx="420"
                    cy="320"
                    r="2.6"
                  /><circle
                    cx="435"
                    cy="340"
                    r="2.6"
                  />
                  <circle
                    cx="60"
                    cy="350"
                    r="2.6"
                  /><circle
                    cx="80"
                    cy="365"
                    r="2.6"
                  />
                </g>

                <!-- 6 ellipses for cluster centers (annotation rings) -->
                <g
                  fill="none"
                  stroke="currentColor"
                  stroke-opacity="0.18"
                  stroke-dasharray="3 3"
                >
                  <ellipse
                    cx="200"
                    cy="200"
                    rx="60"
                    ry="55"
                  />
                  <ellipse
                    cx="385"
                    cy="125"
                    rx="50"
                    ry="40"
                  />
                  <ellipse
                    cx="115"
                    cy="92"
                    rx="45"
                    ry="30"
                  />
                  <ellipse
                    cx="515"
                    cy="285"
                    rx="45"
                    ry="40"
                  />
                  <ellipse
                    cx="335"
                    cy="340"
                    rx="50"
                    ry="35"
                  />
                  <ellipse
                    cx="475"
                    cy="72"
                    rx="40"
                    ry="30"
                  />
                </g>
              </svg>
            </div>

            <div>
              <div class="legend">
                <h3>cluster &rarr; label</h3>
                <ul>
                  <li>
                    <span class="sw"><i
                      class="cluster-1"
                      style="background:#E63946"
                    /><span class="ct">cluster_1</span></span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-2"
                      style="background:#457B9D"
                    /><span class="ct">cluster_2</span></span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-3"
                      style="background:#2A9D8F"
                    /><span class="ct">cluster_3</span></span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-4"
                      style="background:#F4A261"
                    /><span class="ct">cluster_4</span></span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-5"
                      style="background:#D4A437"
                    /><span class="ct">cluster_5</span></span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-6"
                      style="background:#264653"
                    /><span class="ct">cluster_6</span></span>
                  </li>
                </ul>
              </div>
              <div class="csv-preview">
                <div class="head">
                  xener_result.csv &middot; head 4 rows (schematic)
                </div>
                <div class="row">
                  <span class="c0">UMAP_1,UMAP_2,seurat_clusters,xener</span>
                </div>
                <div class="row">
                  <span class="c1">&ndash;,</span><span class="c0"> &ndash;,</span><span class="c0"> &ndash;,</span><span class="c3"> &lt;label&gt;</span>
                </div>
                <div class="row">
                  <span class="c1">&ndash;,</span><span class="c0"> &ndash;,</span><span class="c0"> &ndash;,</span><span class="c3"> &lt;label&gt;</span>
                </div>
                <div class="row">
                  <span class="c1">&ndash;,</span><span class="c0"> &ndash;,</span><span class="c0"> &ndash;,</span><span class="c3"> &lt;label&gt;</span>
                </div>
                <div class="row">
                  <span class="c1">&ndash;,</span><span class="c0"> &ndash;,</span><span class="c0"> &ndash;,</span><span class="c3"> &lt;label&gt;</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ============== #graph ============== -->
      <section id="graph">
        <div class="wrap">
          <div class="sec-head">
            <span class="num">02</span>
            <h2>Why a knowledge graph.</h2>
            <span class="desc">Annotation propagates along weighted <em>homolo</em> and <em>gene&ndash;celltype</em> edges, not a flat lookup.</span>
          </div>
          <div class="graph-wrap">
            <div class="graph-card">
              <!-- schematic subgraph SVG: species root, gene nodes, homolo, celltype -->
              <svg
                viewBox="0 0 540 360"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-label="Schematic knowledge subgraph: species root walking through marker genes and homologs to a celltype, illustrative"
              >
                <defs>
                  <marker
                    id="arr"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path
                      d="M 0 0 L 10 5 L 0 10 z"
                      fill="var(--text-mute)"
                    />
                  </marker>
                </defs>
                <rect
                  width="540"
                  height="360"
                  fill="var(--bg-elev)"
                />

                <!-- edges (drawn first so nodes sit on top) -->
                <g
                  stroke="var(--text-mute)"
                  fill="none"
                  stroke-width="1.2"
                >
                  <line
                    x1="80"
                    y1="80"
                    x2="220"
                    y2="100"
                    marker-end="url(#arr)"
                  >
                    <title>edge species_A &rarr; gene_1, weight 0.X</title>
                  </line>
                  <line
                    x1="80"
                    y1="80"
                    x2="220"
                    y2="180"
                    marker-end="url(#arr)"
                  >
                    <title>edge species_A &rarr; gene_2, weight 0.X</title>
                  </line>
                  <line
                    x1="80"
                    y1="80"
                    x2="220"
                    y2="260"
                    marker-end="url(#arr)"
                  >
                    <title>edge species_A &rarr; gene_3, weight 0.X</title>
                  </line>
                  <line
                    x1="290"
                    y1="100"
                    x2="380"
                    y2="140"
                    marker-end="url(#arr)"
                    stroke-dasharray="4 3"
                  >
                    <title>edge gene_1 &rarr; homolog_1, homolo 0.X</title>
                  </line>
                  <line
                    x1="290"
                    y1="180"
                    x2="380"
                    y2="180"
                    marker-end="url(#arr)"
                    stroke-dasharray="4 3"
                  >
                    <title>edge gene_2 &rarr; homolog_1, homolo 0.X</title>
                  </line>
                  <line
                    x1="290"
                    y1="260"
                    x2="380"
                    y2="220"
                    marker-end="url(#arr)"
                    stroke-dasharray="4 3"
                  >
                    <title>edge gene_3 &rarr; homolog_1, homolo 0.X</title>
                  </line>
                  <line
                    x1="460"
                    y1="180"
                    x2="510"
                    y2="180"
                    marker-end="url(#arr)"
                    stroke-width="1.5"
                  >
                    <title>edge homolog_1 &rarr; celltype_X, weight 0.X</title>
                  </line>
                </g>

                <!-- edge weight labels -->
                <g
                  font-family="ui-monospace, monospace"
                  font-size="10"
                  fill="var(--text-mute)"
                >
                  <text
                    x="120"
                    y="78"
                  >w 0.X</text>
                  <text
                    x="120"
                    y="158"
                  >w 0.X</text>
                  <text
                    x="120"
                    y="238"
                  >w 0.X</text>
                  <text
                    x="320"
                    y="118"
                  >homolo 0.X</text>
                  <text
                    x="320"
                    y="172"
                  >homolo 0.X</text>
                  <text
                    x="320"
                    y="240"
                  >homolo 0.X</text>
                </g>

                <!-- node: species root -->
                <g>
                  <title>species_A species root, weight 0</title>
                  <rect
                    x="30"
                    y="58"
                    width="100"
                    height="46"
                    rx="3"
                    fill="var(--bg-card)"
                    stroke="var(--accent)"
                    stroke-width="1.2"
                  />
                  <text
                    x="80"
                    y="76"
                    text-anchor="middle"
                    font-family="ui-monospace, monospace"
                    font-size="11"
                    fill="var(--text)"
                  >species_A</text>
                  <text
                    x="80"
                    y="92"
                    text-anchor="middle"
                    font-family="ui-monospace, monospace"
                    font-size="10"
                    fill="var(--text-mute)"
                  >species root</text>
                </g>

                <!-- gene nodes (3) -->
                <g>
                  <g>
                    <title>gene_1 marker, edges to homolog_1</title>
                    <circle
                      cx="255"
                      cy="100"
                      r="18"
                      fill="var(--bg-card)"
                      stroke="var(--accent-2)"
                    />
                    <text
                      x="255"
                      y="103"
                      text-anchor="middle"
                      font-family="ui-monospace, monospace"
                      font-size="10"
                      fill="var(--text)"
                    >gene_1</text>
                  </g>
                  <g>
                    <title>gene_2 marker, edges to homolog_1</title>
                    <circle
                      cx="255"
                      cy="180"
                      r="18"
                      fill="var(--bg-card)"
                      stroke="var(--accent-2)"
                    />
                    <text
                      x="255"
                      y="183"
                      text-anchor="middle"
                      font-family="ui-monospace, monospace"
                      font-size="10"
                      fill="var(--text)"
                    >gene_2</text>
                  </g>
                  <g>
                    <title>gene_3 marker, edges to homolog_1</title>
                    <circle
                      cx="255"
                      cy="260"
                      r="18"
                      fill="var(--bg-card)"
                      stroke="var(--accent-2)"
                    />
                    <text
                      x="255"
                      y="263"
                      text-anchor="middle"
                      font-family="ui-monospace, monospace"
                      font-size="10"
                      fill="var(--text)"
                    >gene_3</text>
                  </g>
                </g>

                <!-- homolo (ortholog) node -->
                <g>
                  <title>homolog_1, homolo aggregator for the three gene markers</title>
                  <rect
                    x="370"
                    y="160"
                    width="92"
                    height="40"
                    rx="3"
                    fill="var(--bg-card)"
                    stroke="var(--warn)"
                    stroke-dasharray="3 3"
                  />
                  <text
                    x="416"
                    y="178"
                    text-anchor="middle"
                    font-family="ui-monospace, monospace"
                    font-size="10"
                    fill="var(--text)"
                  >homolog_1</text>
                  <text
                    x="416"
                    y="192"
                    text-anchor="middle"
                    font-family="ui-monospace, monospace"
                    font-size="9"
                    fill="var(--text-mute)"
                  >homolo</text>
                </g>

                <!-- celltype node (the answer) -->
                <g>
                  <title>celltype_X, the resolved annotation, weight 0.X</title>
                  <rect
                    x="495"
                    y="158"
                    width="42"
                    height="46"
                    rx="3"
                    fill="var(--bg-card)"
                    stroke="var(--accent)"
                  />
                  <text
                    x="516"
                    y="178"
                    text-anchor="middle"
                    font-family="ui-monospace, monospace"
                    font-size="10"
                    fill="var(--text)"
                  >c_X</text>
                  <text
                    x="516"
                    y="192"
                    text-anchor="middle"
                    font-family="ui-monospace, monospace"
                    font-size="9"
                    fill="var(--text-mute)"
                  >cell</text>
                </g>

                <!-- node type legend (bottom) -->
                <g
                  font-family="ui-monospace, monospace"
                  font-size="10"
                  fill="var(--text-mute)"
                >
                  <rect
                    x="30"
                    y="320"
                    width="10"
                    height="10"
                    fill="none"
                    stroke="var(--accent)"
                  />
                  <text
                    x="46"
                    y="329"
                  >species</text>
                  <circle
                    cx="120"
                    cy="325"
                    r="5"
                    fill="none"
                    stroke="var(--accent-2)"
                  />
                  <text
                    x="132"
                    y="329"
                  >gene</text>
                  <rect
                    x="180"
                    y="320"
                    width="10"
                    height="10"
                    fill="none"
                    stroke="var(--warn)"
                    stroke-dasharray="2 2"
                  />
                  <text
                    x="196"
                    y="329"
                  >homolo</text>
                  <rect
                    x="250"
                    y="320"
                    width="10"
                    height="10"
                    fill="none"
                    stroke="var(--accent)"
                  />
                  <text
                    x="266"
                    y="329"
                  >celltype</text>
                </g>
              </svg>
            </div>

            <div class="graph-side">
              <h3>Every annotation is a weighted path.</h3>
              <p>
                Each cluster's annotation path is a small graph: a species root, the cluster's
                top marker genes, a <em>homolo</em> aggregator, and a celltype &mdash; with edge
                weights carried from the source knowledge graph.
              </p>
              <p>
                The celltype at the end of a high-weight path wins, and you can read the
                entire trail in
                <a href="#cite"><code>cluster_*_gene2celltype.xml</code></a>.
              </p>
              <pre><span style="color:var(--text-mute)"># cluster_*_gene2celltype.xml (excerpt, schematic)</span>
&lt;node name="gene_X"     type="gene"     weight="0.X"/&gt;
&lt;node name="homolog_1"  type="homolo"   weight="0.X"/&gt;
&lt;node name="celltype_X" type="celltype" weight="0.X"/&gt;
&lt;edge from="gene_X"     to="homolog_1"   weight="0.X"/&gt;
&lt;edge from="homolog_1"  to="celltype_X"  weight="0.X"/&gt;</pre>
            </div>
          </div>
        </div>
      </section>

      <!-- ============== #box ============== -->
      <section id="box">
        <div class="wrap">
          <div class="sec-head">
            <span class="num">03</span>
            <h2>What's in the box.</h2>
            <span class="desc">Three columns, no fluff. Real inputs, real steps, real outputs.</span>
          </div>
          <div class="box-grid">
            <div class="box-col">
              <h3>Input</h3>
              <ul>
                <li><span class="name">.h5ad</span><span class="badge">anndata</span></li>
                <li><span class="name">.fasta</span><span class="badge">protein / nucl.</span></li>
                <li><span class="name">model_species</span><span class="badge">1&ndash;3</span></li>
                <li><span class="name">organ</span><span class="badge">free text</span></li>
                <li><span class="name">max upload</span><span class="badge">&le; 1 GB</span></li>
              </ul>
              <p class="desc">
                A drop of single-cell counts and the matching sequences. Nothing else.
              </p>
            </div>

            <div class="box-col">
              <h3>Pipeline</h3>
              <ul>
                <li><span class="name">init</span><span class="badge">h5ad + fasta &rarr; data_info.yaml</span></li>
                <li><span class="name">markers</span><span class="badge">per-cluster marker genes</span></li>
                <li><span class="name">weights &middot; homolo</span><span class="badge">celltype weights via KG</span></li>
                <li><span class="name">annotation</span><span class="badge">cluster &rarr; celltype</span></li>
                <li><span class="name">refine</span><span class="badge">per-cluster deepening</span></li>
              </ul>
              <p class="desc">
                Each step is checkpointed to <code>data_info.yaml</code>, so a rerun picks up where it stopped.
              </p>
            </div>

            <div class="box-col">
              <h3>Output</h3>
              <ul>
                <li><span class="name">xener_result.zip</span><span class="badge">csv</span></li>
                <li><span class="name">celltype_weight.zip</span><span class="badge">csv</span></li>
                <li><span class="name">cluster_*_gene2celltype.xml</span><span class="badge">xml</span></li>
                <li><span class="name">refine_output/*.zip</span><span class="badge">per-cluster</span></li>
                <li><span class="name">xener.log</span><span class="badge">text</span></li>
              </ul>
              <p class="desc">
                Every <code>.zip</code> wraps a single <code>.csv</code>. The XML keeps the reasoning trail.
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- ============== #how ============== -->
      <section id="how">
        <div class="wrap">
          <div class="sec-head">
            <span class="num">04</span>
            <h2>How it works.</h2>
            <span class="desc">Four pipeline cards, four paragraphs. Same order.</span>
          </div>
          <div class="how">
            <p>
              <span class="muted">Step 01 &middot; init.</span>
              Xener opens the user's <code>.h5ad</code> and <code>.fasta</code>, runs PCA and a
              neighborhood graph, clusters with Leiden, projects to UMAP, and writes a
              <code>data_info.yaml</code> that every later step reads. If the file already
              has UMAP, Xener reuses it.
            </p>
            <p>
              <span class="muted">Step 02 &middot; markers.</span>
              For each cluster, Xener ranks differentially expressed genes
              (default <code>top_num=30</code>, method <code>prod</code>) and writes the
              result as a <code>markers.csv</code> of <em>cluster &rarr; gene</em> pairs.
            </p>
            <p>
              <span class="muted">Step 03 &middot; weights &middot; homolo.</span>
              Markers are projected into the knowledge graph: gene&ndash;celltype edges from
              curated plant resources, plus ortholog (<em>homolo</em>) edges between the
              user's species and the chosen model species. Edge weights decay by
              <code>decay_factor=0.7</code> per hop. <span class="muted">(Card 3 in the hero bundles <code>get_gene_weight</code> + <code>mapping</code> + <code>get_topk_gene</code>; the per-step YAML lives in <code>data_info.yaml</code>.)</span>
            </p>
            <p>
              <span class="muted">Step 04 &middot; annotation &middot; refine.</span>
              For each cluster, Xener walks the graph, scores candidate celltypes by their
              total path weight, and picks the best &mdash; resolving, for example, a cluster
              to a celltype above a configurable weight threshold. The <em>refine</em> pass
              then deepens low-confidence clusters by re-walking from their strongest
              marker. The whole trail is preserved per cluster in
              <code>cluster_*_gene2celltype.xml</code>.
            </p>
          </div>
        </div>
      </section>

      <!-- ============== #cite ============== -->
      <section id="cite">
        <div class="wrap">
          <div class="sec-head">
            <span class="num">05</span>
            <h2>Paper &amp; source.</h2>
            <span class="desc">Under review. Citation block will be filled in on acceptance.</span>
          </div>
          <div class="cite">
            <div class="bib">
              <div class="t">
                [author names withheld &mdash; paper under review]
              </div>
              <div style="margin-top:6px">
                <em>Xener: cross-species single-cell annotation through knowledge-graph propagation of marker orthologs.</em>
              </div>
              <div style="margin-top:10px; color:var(--text-mute)">
                BGI Research Group &middot; preprint forthcoming &middot; 2026
              </div>
              <div style="margin-top:6px; color:var(--text-mute)">
                Subjects: cross-species single-cell annotation, plant model species, knowledge-graph propagation.
              </div>
            </div>
            <div class="links">
              <a
                href="#"
                aria-disabled="true"
                tabindex="-1"
                class="placeholder"
              >[ Paper PDF ] &middot; doi:10.xxxx/xxxxx</a>
              <a
                href="#"
                aria-disabled="true"
                tabindex="-1"
                class="placeholder"
              >[ GitHub ] &middot; github.com/&lt;org&gt;/xener</a>
              <a
                href="#"
                aria-disabled="true"
                tabindex="-1"
                class="placeholder"
              >/docs &middot; API &amp; CLI</a>
              <a
                href="#"
                aria-disabled="true"
                tabindex="-1"
                class="placeholder"
              >placeholder@example.invalid</a>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer role="contentinfo">
      <div class="wrap">
        <div class="foot-main">
          <span class="foot-brand">
            <img
              class="mark"
              src="@/assets/logo.svg"
              alt=""
              width="22"
              height="22"
            >
            <span class="name">xener</span>
          </span>
          <nav
            class="foot-links"
            aria-label="Footer"
          >
            <a href="#hero">hero</a>
            <a href="#schematic">schematic</a>
            <a href="#graph">graph</a>
            <a href="#box">box</a>
            <a href="#how">how</a>
            <a href="#cite">cite</a>
          </nav>
          <button
            class="top-btn"
            type="button"
            aria-label="Back to top"
            @click="scrollToTop"
          >
            &uarr; top
          </button>
        </div>
        <div class="foot-meta">
          <div class="copyright">
            &copy; 2026 BGI Research Group. All rights reserved.
          </div>
          <div class="build">
            xener &middot; cross-species single-cell annotation &middot; built 2026-06-08
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>

<script>
// 页面级路由 view 命名为多词，满足 vue/multi-word-component-names。
// 该组件仅由 router 按 name 加载，不会作为 <Landing /> 标签出现。
export default { name: 'LandingPage' }
</script>

<script setup>
function scrollToTop() {
  const reduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
}
</script>

<style scoped>
/* ---------- tokens (scoped to .landing-page, light-only permanent defaults) ---------- */
.landing-page {
  --bg: var(--color-bg);
  --bg-elev: var(--color-surface);
  --bg-card: var(--color-surface);
  --border: var(--color-border);
  --border-strong: var(--color-border-strong);
  --text: var(--color-text);
  --text-dim: var(--color-text-secondary);
  --text-mute: var(--color-text-muted);
  --accent: var(--color-primary);
  --accent-2: var(--color-accent-secondary);
  --accent-2-dim: var(--color-primary-light);
  --warn: var(--color-accent);
  --err: var(--color-danger);
  --grid-line: #0D73770d;
  --mono: var(--font-mono);
  --sans: var(--font-sans);

  background: var(--bg);
  color: var(--text);
  font-family: var(--sans);
  -webkit-font-smoothing: antialiased;
  min-height: 100vh;
  scroll-behavior: smooth;
  /* nav is fixed; pad the page so the hero isn't hidden under it (D-L14) */
  padding-top: 60px;
}

.landing-page * {
  box-sizing: border-box;
}

/* ---------- focus ring (keyboard-only) ---------- */
.landing-page a:focus-visible,
.landing-page button:focus-visible,
.landing-page [tabindex]:focus-visible {
  outline: 2px solid var(--accent-2);
  outline-offset: 2px;
}

/* ---------- reduced motion ---------- */
@media (prefers-reduced-motion: reduce) {
  .landing-page {
    scroll-behavior: auto;
  }
  .landing-page .pill.run .dot {
    animation: none !important;
  }
  .landing-page .cursor {
    animation: none !important;
  }
}

/* ---------- pulse keyframes (running-status dot, opacity only) ---------- */
@keyframes pulse-dot {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.4;
  }
}
@keyframes cursor-blink {
  0%,
  49% {
    opacity: 1;
  }
  50%,
  100% {
    opacity: 0;
  }
}

/* ---------- base ---------- */
.landing-page a {
  color: var(--accent-2);
  text-decoration: none;
}
.landing-page a:hover {
  color: var(--text);
  text-decoration: underline;
}
.landing-page code,
.landing-page .mono,
.landing-page pre,
.landing-page kbd {
  font-family: var(--mono);
}
.landing-page .wrap {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 32px;
}

/* ---------- skip link (first focusable element) ---------- */
.landing-page a.skip {
  position: absolute;
  left: -9999px;
  top: 8px;
  background: var(--bg-elev);
  color: var(--accent-2);
  padding: 2px 8px;
  font-family: var(--mono);
  font-size: 12.5px;
  z-index: 100;
}
.landing-page a.skip:focus-visible {
  left: 8px;
  top: 8px;
}

/* ---------- NAV (fixed) ---------- */
.landing-page nav.top {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 10;
  background: color-mix(in srgb, var(--bg) 88%, transparent);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--border);
}
.landing-page nav.top .row {
  display: flex;
  align-items: center;
  gap: 24px;
  height: 60px;
}
.landing-page .logo {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  font-family: var(--mono);
  font-size: 15px;
  color: var(--text);
}
.landing-page .logo .mark {
  width: 28px;
  height: 28px;
  display: block;
}
.landing-page .logo .name {
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
.landing-page nav .links {
  display: flex;
  gap: 22px;
  font-family: var(--mono);
  font-size: 13.5px;
}
.landing-page nav .links a {
  color: var(--accent-2);
}
.landing-page nav .links a:hover {
  color: var(--text);
  text-decoration: none;
}
.landing-page .spacer {
  flex: 1;
}
.landing-page .nav-right {
  display: flex;
  align-items: center;
  gap: 16px;
  font-family: var(--mono);
  font-size: 13.5px;
}
.landing-page .nav-right a.try-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 18px;
  background: var(--accent);
  border: 1px solid var(--accent);
  border-radius: var(--radius-md);
  color: var(--color-text-inverse);
  font-weight: 600;
  letter-spacing: 0.02em;
  transition: background-color 160ms, border-color 160ms;
}
.landing-page .nav-right a.try-link:hover {
  background: color-mix(in srgb, var(--accent) 85%, #000);
  border-color: color-mix(in srgb, var(--accent) 85%, #000);
  color: var(--color-text-inverse);
  text-decoration: none;
}
.landing-page .nav-right a.try-link .arrow {
  transition: transform 160ms;
}
.landing-page .nav-right a.try-link:hover .arrow {
  transform: translateX(2px);
}

/* ---------- HERO ---------- */
.landing-page .hero,
.landing-page #hero {
  scroll-margin-top: 80px;
}
.landing-page #hero {
  padding: 72px 0 56px;
}
.landing-page .eyebrow {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--text-mute);
  letter-spacing: 0.08em;
  margin-bottom: 18px;
}
.landing-page #hero h1 {
  font-family: var(--mono);
  font-size: 56px;
  font-weight: 600;
  line-height: 1.05;
  letter-spacing: -0.02em;
  margin: 0 0 18px;
  max-width: 880px;
}
.landing-page .tag {
  font-size: 19px;
  line-height: 1.45;
  color: var(--text-dim);
  max-width: 640px;
  margin: 0 0 18px;
}
.landing-page .tagline-secondary {
  font-size: 15px;
  line-height: 1.55;
  color: var(--text-dim);
  max-width: 640px;
  margin: 0 0 36px;
}

/* ---------- pipeline step cards ---------- */
.landing-page .pipeline {
  display: grid;
  grid-template-columns: 1.35fr 1fr 1.15fr 0.95fr;
  grid-template-rows: auto auto;
  gap: 14px;
}
.landing-page .step {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  min-height: 200px;
  max-height: 280px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.landing-page .step .head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-elev);
  font-family: var(--mono);
  font-size: 11.5px;
  color: var(--text-dim);
}
.landing-page .step .head .title {
  color: var(--text);
}
.landing-page .step .head .meta {
  color: var(--text-mute);
  font-size: 11px;
}
.landing-page .step .body {
  padding: 14px 14px 12px;
  font-family: var(--mono);
  font-size: 12px;
  line-height: 1.55;
  flex: 1;
}
.landing-page .step .body .cmd {
  color: var(--text);
}
.landing-page .step .body .cmd .prompt {
  color: var(--accent);
  margin-right: 6px;
}
.landing-page .step .body .out {
  color: var(--text-dim);
}
.landing-page .step .body .out .k {
  color: var(--accent);
}
.landing-page .step .body .out .n {
  color: var(--text);
}
.landing-page .step .body .out .w {
  color: var(--warn);
}
.landing-page .step .body .out .meta {
  color: var(--text-mute);
}
.landing-page .step .body .out .ok {
  color: var(--accent);
}
.landing-page .step .body .out .e {
  color: var(--err);
}
.landing-page .cursor {
  animation: cursor-blink 1s steps(1) infinite;
}
.landing-page .step .foot {
  border-top: 1px solid var(--border);
  padding: 7px 12px;
  font-family: var(--mono);
  font-size: 11px;
  color: var(--text-mute);
  display: flex;
  justify-content: space-between;
}
.landing-page .pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 500;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
}
.landing-page .pill .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.landing-page .pill.done {
  color: var(--accent);
  border-color: color-mix(in srgb, var(--accent) 30%, var(--border-strong));
}
.landing-page .pill.done .dot {
  background: var(--accent);
}
.landing-page .pill.run {
  color: var(--warn);
  border-color: color-mix(in srgb, var(--warn) 30%, var(--border-strong));
}
.landing-page .pill.run .dot {
  background: var(--warn);
  animation: pulse-dot 1.5s ease-in-out infinite;
}
.landing-page .pill.queue {
  color: var(--text-dim);
  border-color: var(--border-strong);
}
.landing-page .pill.queue .dot {
  background: var(--text-dim);
}
.landing-page .pill.fail {
  color: var(--err);
  border-color: color-mix(in srgb, var(--err) 30%, var(--border-strong));
}
.landing-page .pill.fail .dot {
  background: var(--err);
}

/* ---------- asymmetric grid placement (4 step cards, no CTA) ---------- */
.landing-page .step.s1 {
  grid-row: 1 / span 2;
}
.landing-page .step.s2 {
  grid-column: 2;
  grid-row: 1;
}
.landing-page .step.s3 {
  grid-column: 3;
  grid-row: 1;
}
.landing-page .step.s4 {
  grid-column: 2 / span 2;
  grid-row: 2;
}

/* ---------- SECTIONS ---------- */
.landing-page section {
  padding: 88px 0;
  border-top: 1px solid var(--border);
  scroll-margin-top: 80px;
}
.landing-page .sec-head {
  display: flex;
  align-items: baseline;
  gap: 14px;
  margin-bottom: 32px;
}
.landing-page .sec-head .num {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--text-mute);
}
.landing-page .sec-head h2 {
  font-family: var(--mono);
  font-weight: 600;
  font-size: 40px;
  letter-spacing: -0.02em;
  line-height: 1.1;
  margin: 0;
}
.landing-page .sec-head .desc {
  color: var(--text-dim);
  font-size: 15px;
  margin-left: auto;
  max-width: 420px;
}

/* ---------- #schematic ---------- */
.landing-page .result-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 28px;
  align-items: start;
}
.landing-page .umap-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 16px;
}
.landing-page .umap-card .head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: var(--mono);
  font-size: 11.5px;
  color: var(--text-dim);
  margin-bottom: 10px;
}
.landing-page .umap-card svg {
  display: block;
  width: 100%;
  height: auto;
}
.landing-page .legend {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 16px;
}
.landing-page .legend h3 {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--text-dim);
  font-weight: 500;
  margin: 0 0 12px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.landing-page .legend ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.landing-page .legend li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--mono);
  font-size: 12.5px;
  padding: 5px 0;
  border-bottom: 1px solid var(--border);
}
.landing-page .legend li:last-child {
  border-bottom: none;
}
.landing-page .legend .sw {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.landing-page .legend .sw i {
  width: 9px;
  height: 9px;
  display: inline-block;
}
.landing-page .legend .ct {
  color: var(--text);
}
.landing-page .legend .pct {
  color: var(--text-mute);
  font-size: 11.5px;
}
.landing-page .csv-preview {
  margin-top: 18px;
  background: var(--bg-elev);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 12px 14px;
  font-family: var(--mono);
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-dim);
  overflow-x: auto;
}
.landing-page .csv-preview .head {
  color: var(--text-mute);
  margin-bottom: 6px;
}
.landing-page .csv-preview .row .c0 {
  color: var(--text);
}
.landing-page .csv-preview .row .c1 {
  color: var(--accent-2);
}
.landing-page .csv-preview .row .c3 {
  color: var(--accent);
}

/* ---------- abstract 6-color cluster palette (schematic UMAP) ---------- */
.landing-page .cluster-1 {
  fill: #e63946;
}
.landing-page .cluster-2 {
  fill: #457b9d;
}
.landing-page .cluster-3 {
  fill: #2a9d8f;
}
.landing-page .cluster-4 {
  fill: #f4a261;
}
.landing-page .cluster-5 {
  fill: #d4a437;
}
.landing-page .cluster-6 {
  fill: #264653;
}

/* ---------- #graph ---------- */
.landing-page .graph-wrap {
  display: grid;
  grid-template-columns: 1fr 0.9fr;
  gap: 32px;
  align-items: center;
}
.landing-page .graph-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 12px;
}
.landing-page .graph-card svg {
  display: block;
  width: 100%;
  height: auto;
}
.landing-page .graph-side h3 {
  font-family: var(--mono);
  font-size: 22px;
  line-height: 1.3;
  margin: 0 0 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.landing-page .graph-side p {
  color: var(--text-dim);
  font-size: 14.5px;
  line-height: 1.55;
  margin: 0 0 14px;
}
.landing-page .graph-side p a {
  color: var(--accent-2);
}
.landing-page .graph-side pre {
  margin: 0;
  padding: 12px 14px;
  background: var(--bg-elev);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  font-family: var(--mono);
  font-size: 11.5px;
  color: var(--text-dim);
  overflow-x: auto;
}

/* ---------- #box ---------- */
.landing-page .box-grid {
  display: grid;
  grid-template-columns: 1fr 1.4fr 1fr;
  gap: 20px;
}
.landing-page .box-col {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 20px 22px;
}
.landing-page .box-col h3 {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--text-mute);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-weight: 500;
  margin: 0 0 14px;
}
.landing-page .box-col ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.landing-page .box-col li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid var(--border);
  font-family: var(--mono);
  font-size: 12.5px;
}
.landing-page .box-col li:last-child {
  border-bottom: none;
}
.landing-page .box-col .name {
  color: var(--text);
}
.landing-page .box-col .badge {
  color: var(--text-mute);
  border: 1px solid var(--border-strong);
  padding: 1px 6px;
  border-radius: var(--radius-md);
  font-size: 11px;
}
.landing-page .box-col .desc {
  color: var(--text-dim);
  font-size: 12px;
  margin-top: 14px;
  line-height: 1.5;
}

/* ---------- #how ---------- */
.landing-page .how {
  max-width: 760px;
}
.landing-page .how p {
  font-size: 15px;
  line-height: 1.6;
  color: var(--text);
  margin: 0 0 18px;
}
.landing-page .how p a {
  color: var(--accent-2);
}
.landing-page .how code {
  background: var(--bg-elev);
  border: 1px solid var(--border);
  padding: 1px 6px;
  border-radius: var(--radius-md);
  font-size: 12.5px;
}
.landing-page .how .muted {
  color: var(--text-mute);
}

/* ---------- #cite ---------- */
.landing-page .cite {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 24px 28px;
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 28px;
  align-items: start;
}
.landing-page .cite .bib {
  font-family: var(--mono);
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text-dim);
}
.landing-page .cite .bib .t {
  color: var(--text);
}
.landing-page .cite .links {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-family: var(--mono);
  font-size: 13px;
}
.landing-page .cite .links a {
  color: var(--accent-2);
}
.landing-page .cite .links .placeholder {
  color: var(--text-mute);
  text-decoration: none;
  cursor: not-allowed;
}
.landing-page .cite .links .placeholder:hover {
  color: var(--text-mute);
  text-decoration: none;
}

/* ---------- FOOTER ---------- */
.landing-page footer {
  border-top: 1px solid var(--border);
  background: var(--bg-elev);
  padding: 36px 0 40px;
  color: var(--text-mute);
  font-family: var(--mono);
  font-size: 13px;
}
.landing-page footer .foot-main {
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
}
.landing-page footer .foot-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--text);
}
.landing-page footer .foot-brand .mark {
  width: 22px;
  height: 22px;
  display: block;
}
.landing-page footer .foot-brand .name {
  font-size: 14.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
.landing-page footer .foot-links {
  display: flex;
  gap: 20px;
  font-size: 13px;
}
.landing-page footer .foot-links a {
  color: var(--accent-2);
}
.landing-page footer .foot-links a:hover {
  color: var(--text);
  text-decoration: none;
}
.landing-page footer .top-btn {
  appearance: none;
  background: transparent;
  border: 0;
  color: var(--accent-2);
  font: inherit;
  cursor: pointer;
  padding: 4px 0;
  margin-left: auto;
}
.landing-page footer .top-btn:hover {
  color: var(--text);
  text-decoration: underline;
}
.landing-page footer .foot-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}
.landing-page footer .foot-meta .copyright {
  color: var(--text-dim);
}
.landing-page footer .foot-meta .build {
  color: var(--text-mute);
}

/* ---------- RESPONSIVE (down to 1024) ---------- */
@media (max-width: 1180px) {
  .landing-page .pipeline {
    grid-template-columns: 1.2fr 1fr 1fr 0.9fr;
  }
}
@media (max-width: 1024px) {
  .landing-page .wrap {
    padding: 0 22px;
  }
  .landing-page #hero h1 {
    font-size: 44px;
  }
  .landing-page .sec-head h2 {
    font-size: 32px;
  }
  .landing-page .pipeline {
    grid-template-columns: 1fr 1fr;
  }
  .landing-page .step.s1,
  .landing-page .step.s2,
  .landing-page .step.s3,
  .landing-page .step.s4 {
    grid-column: auto;
    grid-row: auto;
  }
  .landing-page .step.s1 {
    grid-column: 1 / span 2;
  }
  .landing-page .result-grid,
  .landing-page .graph-wrap,
  .landing-page .box-grid,
  .landing-page .cite {
    grid-template-columns: 1fr;
  }
  .landing-page nav .links {
    display: none;
  }
}
@media (max-width: 767px) {
  .landing-page #hero {
    padding: 32px 0 24px;
  }
  .landing-page #hero h1 {
    font-size: 32px;
  }
  .landing-page .tag,
  .landing-page .tagline-secondary {
    font-size: 15px;
  }
  .landing-page .pipeline {
    grid-template-columns: 1fr;
  }
  .landing-page .step.s1 {
    grid-column: 1;
  }
}
</style>
