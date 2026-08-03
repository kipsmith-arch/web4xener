<template>
  <div class="landing-page">
    <a
      class="skip"
      href="#intro"
    >Skip to main content</a>

    <main>
      <!-- ============== #intro ============== -->
      <section
        id="intro"
        tabindex="-1"
      >
        <div class="wrap">
          <h1>Xener</h1>
          <p class="tag">
            Cross-species single-cell cell-type annotation, grounded in a knowledge graph.
          </p>
          <div
            class="intro-motifs"
            aria-hidden="true"
          >
            <svg
              class="motif"
              viewBox="0 0 80 80"
              xmlns="http://www.w3.org/2000/svg"
            >
              <circle
                cx="40"
                cy="40"
                r="26"
                fill="none"
                stroke="var(--accent)"
                stroke-width="2"
              />
              <circle
                cx="44"
                cy="36"
                r="9"
                fill="var(--accent)"
                fill-opacity="0.22"
                stroke="var(--accent)"
                stroke-width="1.5"
              />
            </svg>
            <span class="arrow">&rarr;</span>
            <svg
              class="motif"
              viewBox="0 0 80 80"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g
                stroke="var(--text-mute)"
                stroke-width="1.2"
                opacity="0.4"
              >
                <line
                  x1="26"
                  y1="16"
                  x2="54"
                  y2="16"
                />
                <line
                  x1="20"
                  y1="24"
                  x2="60"
                  y2="24"
                />
                <line
                  x1="26"
                  y1="32"
                  x2="54"
                  y2="32"
                />
                <line
                  x1="26"
                  y1="48"
                  x2="54"
                  y2="48"
                />
                <line
                  x1="20"
                  y1="56"
                  x2="60"
                  y2="56"
                />
                <line
                  x1="26"
                  y1="64"
                  x2="54"
                  y2="64"
                />
              </g>
              <path
                d="M40,8 L54,16 L60,24 L54,32 L40,40 L26,48 L20,56 L26,64 L40,72"
                fill="none"
                stroke="var(--accent)"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <path
                d="M40,8 L26,16 L20,24 L26,32 L40,40 L54,48 L60,56 L54,64 L40,72"
                fill="none"
                stroke="var(--accent-2)"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <span class="arrow">&rarr;</span>
            <svg
              class="motif"
              viewBox="0 0 80 80"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g
                stroke="var(--text-mute)"
                stroke-width="1.2"
                opacity="0.45"
                fill="none"
              >
                <line
                  x1="40"
                  y1="14"
                  x2="18"
                  y2="40"
                />
                <line
                  x1="40"
                  y1="14"
                  x2="62"
                  y2="40"
                />
                <line
                  x1="18"
                  y1="40"
                  x2="40"
                  y2="66"
                />
                <line
                  x1="62"
                  y1="40"
                  x2="40"
                  y2="66"
                />
                <line
                  x1="18"
                  y1="40"
                  x2="62"
                  y2="40"
                  opacity="0.5"
                />
              </g>
              <circle
                cx="40"
                cy="14"
                r="7"
                fill="var(--bg-elev)"
                stroke="var(--accent)"
                stroke-width="2"
              />
              <circle
                cx="18"
                cy="40"
                r="6"
                fill="var(--bg-elev)"
                stroke="var(--accent-2)"
                stroke-width="1.8"
              />
              <circle
                cx="62"
                cy="40"
                r="6"
                fill="var(--bg-elev)"
                stroke="var(--accent-2)"
                stroke-width="1.8"
              />
              <rect
                x="32"
                y="59"
                width="16"
                height="14"
                rx="2"
                fill="var(--bg-elev)"
                stroke="var(--accent)"
                stroke-width="2"
              />
            </svg>
          </div>
        </div>
      </section>

      <!-- ============== #result ============== -->
      <section id="result">
        <div class="wrap">
          <div class="sec-head">
            <span class="num">01</span>
            <h2>What a result looks like.</h2>
            <span class="desc">A demo, not a real result.</span>
          </div>
          <div class="result-grid">
            <div class="umap-card hover-lift">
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
              <div class="legend hover-lift">
                <h3>cluster &rarr; label</h3>
                <ul>
                  <li>
                    <span class="sw"><i
                      class="cluster-1"
                      style="background:#E63946"
                    /><span class="ct">cluster_1</span></span>
                    <span class="lbl">parenchyma</span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-2"
                      style="background:#457B9D"
                    /><span class="ct">cluster_2</span></span>
                    <span class="lbl">epidermis</span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-3"
                      style="background:#2A9D8F"
                    /><span class="ct">cluster_3</span></span>
                    <span class="lbl">xylem</span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-4"
                      style="background:#F4A261"
                    /><span class="ct">cluster_4</span></span>
                    <span class="lbl">phloem</span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-5"
                      style="background:#D4A437"
                    /><span class="ct">cluster_5</span></span>
                    <span class="lbl">meristem</span>
                  </li>
                  <li>
                    <span class="sw"><i
                      class="cluster-6"
                      style="background:#264653"
                    /><span class="ct">cluster_6</span></span>
                    <span class="lbl">collenchyma</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ============== #how ============== -->
      <section id="how">
        <div class="wrap">
          <div class="sec-head">
            <span class="num">02</span>
            <h2>How it works.</h2>
            <span class="desc">A knowledge graph carries the annotation, and four steps walk it.</span>
          </div>
          <div class="graph-wrap">
            <div class="graph-card hover-lift">
              <!-- schematic subgraph SVG: cluster, gene nodes, homolo, celltype -->
              <svg
                viewBox="0 0 540 360"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-label="Schematic knowledge subgraph: cluster walking through marker genes and homologs to a celltype, illustrative"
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
                    <title>edge cluster_A &rarr; gene_1, weight 0.X</title>
                  </line>
                  <line
                    x1="80"
                    y1="80"
                    x2="220"
                    y2="180"
                    marker-end="url(#arr)"
                  >
                    <title>edge cluster_A &rarr; gene_2, weight 0.X</title>
                  </line>
                  <line
                    x1="80"
                    y1="80"
                    x2="220"
                    y2="260"
                    marker-end="url(#arr)"
                  >
                    <title>edge cluster_A &rarr; gene_3, weight 0.X</title>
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

                <!-- node: cluster -->
                <g>
                  <title>cluster_A cluster, weight 0</title>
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
                  >cluster_A</text>
                  <text
                    x="80"
                    y="92"
                    text-anchor="middle"
                    font-family="ui-monospace, monospace"
                    font-size="10"
                    fill="var(--text-mute)"
                  >cluster</text>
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
                  >cluster</text>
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
                A path runs: cluster &rarr; marker genes &rarr; <em>homolog</em> &rarr; celltype,
                with weights from the knowledge graph. The highest-weight path wins.
              </p>
              <p>
                The full trail lives in cluster_*_gene2celltype.xml.
              </p>
            </div>
          </div>

          <div class="how">
            <p>
              <span class="muted">Step 01 &middot; init.</span>
              Open .h5ad + .fasta, run PCA, Leiden clustering, UMAP. A checkpoint file
              lets every later step resume.
            </p>
            <p>
              <span class="muted">Step 02 &middot; markers.</span>
              Rank differentially expressed genes per cluster, keep the top markers.
            </p>
            <p>
              <span class="muted">Step 03 &middot; weights &middot; homolo.</span>
              Project markers into the graph: gene&ndash;celltype edges plus cross-species
              homolog edges. Weights decay 0.7 per hop.
            </p>
            <p>
              <span class="muted">Step 04 &middot; annotation &middot; refine.</span>
              Walk the graph, score celltypes by total path weight, pick the best. A refine
              pass deepens low-confidence clusters. The trail lands in
              cluster_*_gene2celltype.xml.
            </p>
          </div>
        </div>
      </section>

      <!-- ============== #io ============== -->
      <section id="io">
        <div class="wrap">
          <div class="sec-head">
            <span class="num">03</span>
            <h2>Inputs and outputs.</h2>
            <span class="desc">What you upload, and what you get back.</span>
          </div>
          <div class="box-grid">
            <div class="box-col hover-lift">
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

            <div class="box-col hover-lift">
              <h3>Output</h3>
              <ul>
                <li><span class="name">xener_result.zip</span><span class="badge">csv</span></li>
                <li><span class="name">celltype_weight.zip</span><span class="badge">csv</span></li>
                <li><span class="name">cluster_*_gene2celltype.xml</span><span class="badge">xml</span></li>
                <li><span class="name">refine_output/*.zip</span><span class="badge">per-cluster</span></li>
                <li><span class="name">xener.log</span><span class="badge">text</span></li>
              </ul>
              <p class="desc">
                Every .zip wraps a single .csv. The XML keeps the reasoning trail.
              </p>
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

<script setup>
import { defineOptions } from 'vue'
defineOptions({ name: 'LandingPage' })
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

  background: transparent;
  color: var(--text);
  font-family: var(--sans);
  -webkit-font-smoothing: antialiased;
  min-height: 100vh;
  scroll-behavior: smooth;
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
  font-size: var(--font-size-sm);
  z-index: 100;
}
.landing-page a.skip:focus-visible {
  left: 8px;
  top: 8px;
}

/* ---------- #intro ---------- */
.landing-page #intro {
  scroll-margin-top: 80px;
  padding: 104px 0 88px;
  text-align: center;
}
.landing-page #intro h1 {
  font-family: var(--mono);
  font-size: var(--font-size-hero);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.04em;
  margin: 0 0 24px;
}
.landing-page #intro .tag {
  font-size: var(--font-size-20);
  line-height: 1.5;
  color: var(--text-dim);
  max-width: 620px;
  margin: 0 auto 44px;
}
.landing-page .intro-motifs {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 22px;
}
.landing-page .intro-motifs .motif {
  display: block;
  width: 64px;
  height: 64px;
}
.landing-page .intro-motifs .arrow {
  font-family: var(--mono);
  font-size: var(--font-size-22);
  color: var(--text-mute);
}

/* ---------- SECTIONS ---------- */
.landing-page section {
  padding: 88px 0;
  border-top: 1px solid var(--border);
  scroll-margin-top: 80px;
}
.landing-page .sec-head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 32px;
}
.landing-page .sec-head .num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 50%;
  background:
    radial-gradient(circle at 72% 28%, var(--color-accent-light) 0 3.5px, transparent 4.5px),
    var(--bg-elev);
  border: 1.5px solid var(--color-accent);
  color: var(--color-accent-text);
  font-family: var(--mono);
  font-size: var(--font-size-sm);
  font-weight: 600;
}
.landing-page .sec-head h2 {
  font-family: var(--mono);
  font-weight: 600;
  font-size: var(--font-size-4xl);
  letter-spacing: -0.02em;
  line-height: 1.1;
  margin: 0;
}
.landing-page .sec-head .desc {
  color: var(--text-dim);
  font-size: var(--font-size-base);
  margin-left: auto;
  max-width: 420px;
}

/* ---------- #result ---------- */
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
  box-shadow: var(--shadow-card);
}
.landing-page .umap-card.hover-lift:hover {
  box-shadow: var(--shadow-md);
}
.landing-page .umap-card .head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: var(--mono);
  font-size: var(--font-size-sm);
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
  box-shadow: var(--shadow-card);
}
.landing-page .legend.hover-lift:hover {
  box-shadow: var(--shadow-md);
}
.landing-page .legend h3 {
  font-family: var(--mono);
  font-size: var(--font-size-sm);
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
  font-size: var(--font-size-sm);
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
.landing-page .legend .lbl {
  color: var(--text-dim);
}
.landing-page .legend .pct {
  color: var(--text-mute);
  font-size: var(--font-size-sm);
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

/* ---------- #how (graph) ---------- */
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
  box-shadow: var(--shadow-card);
}
.landing-page .graph-card.hover-lift:hover {
  box-shadow: var(--shadow-md);
}
.landing-page .graph-card svg {
  display: block;
  width: 100%;
  height: auto;
}
.landing-page .graph-side h3 {
  font-family: var(--mono);
  font-size: var(--font-size-22);
  line-height: 1.3;
  margin: 0 0 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.landing-page .graph-side p {
  color: var(--text-dim);
  font-size: var(--font-size-base);
  line-height: 1.55;
  margin: 0 0 14px;
}


/* ---------- #io ---------- */
.landing-page .box-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
.landing-page .box-col {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 20px 22px;
  box-shadow: var(--shadow-card);
}
.landing-page .box-col.hover-lift:hover {
  box-shadow: var(--shadow-md);
}
.landing-page .box-col h3 {
  font-family: var(--mono);
  font-size: var(--font-size-sm);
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
  font-size: var(--font-size-sm);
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
  font-size: var(--font-size-xs);
}
.landing-page .box-col .desc {
  color: var(--text-dim);
  font-size: var(--font-size-sm);
  margin-top: 14px;
  line-height: 1.5;
}

/* ---------- #how ---------- */
.landing-page .how {
  max-width: 760px;
}
.landing-page .how p {
  font-size: var(--font-size-base);
  line-height: 1.6;
  color: var(--text);
  margin: 0 0 18px;
}
.landing-page .how .muted {
  color: var(--text-mute);
}

/* ---------- FOOTER ---------- */
.landing-page footer {
  border-top: 1px solid var(--border);
  background: var(--bg-elev);
  padding: 36px 0 40px;
  color: var(--text-mute);
  font-family: var(--mono);
  font-size: var(--font-size-sm);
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
  font-size: var(--font-size-base);
  font-weight: 600;
  letter-spacing: 0.02em;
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
@media (max-width: 1024px) {
  .landing-page .wrap {
    padding: 0 22px;
  }
  .landing-page #intro h1 {
    font-size: var(--font-size-hero-md);
  }
  .landing-page .sec-head h2 {
    font-size: var(--font-size-3xl);
  }
  .landing-page .result-grid,
  .landing-page .graph-wrap,
  .landing-page .box-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 767px) {
  .landing-page #intro {
    padding: 56px 0 48px;
  }
  .landing-page #intro h1 {
    font-size: var(--font-size-hero-sm);
  }
  .landing-page #intro .tag {
    font-size: var(--font-size-base);
  }
  .landing-page .intro-motifs {
    gap: 14px;
  }
  .landing-page .intro-motifs .motif {
    width: 48px;
    height: 48px;
  }
}
</style>
