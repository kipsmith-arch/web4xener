// ============================================================================
// Cite 页面内容模板
// 手动修改本文件中的内容后，重新编译（npm run build）即可更新页面。
// 字段说明见每个注释；placeholder 为占位文本，可整行替换。
// ============================================================================

export const citeTemplate = {
  // ---- 引用块（左上 .bib，copy 按钮复制的内容）----
  bib: {
    // 作者行：审稿阶段可用占位，录用后替换为真实作者
    authors: '[author names withheld — paper under review]',
    // 论文标题
    title:
      'Xener: cross-species single-cell annotation through knowledge-graph propagation of marker orthologs.',
    // 机构 · 版本 · 年份
    meta: 'BGI Research Group · preprint forthcoming · 2026',
    // 关键词 / 主题
    subjects:
      'Subjects: cross-species single-cell annotation, plant model species, knowledge-graph propagation.',
  },

  // ---- 作者 / 机构板块标题（i18n 维护：frontend/src/i18n/locales/*.js）----
  //      authorsTitle / institutionsTitle 已迁至 i18n，此处不再定义。

  // ---- 作者信息展示 ----
  // 注意：下方 authors[] 与上面的 bib.authors 是两处独立内容——
  //       引用块复制（copy）用的是 bib.authors，作者卡片展示用的是 authors[]。
  //       录用后请同时更新这两处。
  authors: [
    { name: '[ Author One ]', affiliation: 'BGI Research Group' },
    { name: '[ Author Two ]', affiliation: 'BGI Research Group' },
    { name: '[ Author Three ]', affiliation: '[ Institution B ]' },
  ],

  // ---- 机构信息展示 ----
  institutions: [
    { name: 'BGI Research Group', location: 'Shenzhen, China' },
    { name: '[ Institution B ]', location: '[ City, Country ]' },
  ],

  // ---- 链接列表（label 为名称，note 为补充说明；href 填写真实地址后点击新标签页打开）----
  links: [
    { label: '[ Paper PDF ]', note: 'doi:10.xxxx/xxxxx', href: '#' },
    { label: '[ GitHub ]', note: 'github.com/BGIResearch/Xener', href: 'https://github.com/BGIResearch/Xener' },
    { label: '[ PyPI ]', note: 'pypi.org/project/xener', href: 'https://pypi.org/project/xener' },
    // { label: '/docs', note: 'API & CLI', href: '#' },
    // { label: 'placeholder@example.invalid', note: '', href: '#' },
  ],
}
