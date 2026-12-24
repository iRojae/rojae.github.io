// Build a homepage preview in memory. The portfolio source stays untouched.
export function withTutoringLinks(html) {
  if (html.includes('href="/tutoring/"')) throw Error('The portfolio already has a tutoring link.');
  function insertAt(marker, replacement) {
    if (html.split(marker).length !== 2) throw Error('Check the portfolio layout near ' + marker);
    html = html.replace(marker, () => replacement);
  }
  const contact = '<a href="#contact">Contact</a>';
  insertAt(contact, '<a href="/tutoring/">Tutoring</a>\n      ' + contact);
  const copy = '<p>For research, collaboration, graduate school, or internship opportunities.</p>';
  insertAt(copy, copy + '\n        <a class="tutoring-contact" href="/tutoring/">Math &amp; Physics Tutoring →</a>');
  insertAt('</style>', `
    .tutoring-contact { display: inline-block; margin-top: 13px; font-size: 15px; }
    .tutoring-contact:is(:hover, :focus-visible) { text-decoration: underline; text-underline-offset: 4px; }

    /* Use the existing menu button when six links would crowd the name. */
    @media (max-width: 650px) {
      nav { padding: 6px 5%; }
      nav h2 { font-size: 18px; }
      nav .nav-toggle, nav.is-open .nav-toggle { display: flex; }
      nav .nav-links { display: none; }
      nav.is-open .nav-links {
        display: flex;
        position: absolute;
        inset: 100% 0 auto;
        flex-direction: column;
        align-items: stretch;
        padding: 8px 6% 20px;
        max-height: calc(100dvh - 56px);
        overflow-y: auto;
        background: #edf6f9;
      }
      nav .nav-links a { text-align: left; font-size: 16px; padding: 11px 0; margin: 0; }
    }
  </style>`);
  // Keep the portfolio's scroll tracker scoped to fragment links.
  insertAt('navLinks.forEach(link => {\n        link.addEventListener(\'click\', closeMobileNav);',
    `document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && nav.classList.contains('is-open')) {
          closeMobileNav();
          navToggle.focus();
        }
      });
      document.addEventListener('click', event => {
        if (!nav.contains(event.target)) closeMobileNav();
      });
      nav.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', closeMobileNav);`);
  return html;
}

// Only the portfolio preview needs public gallery, video and CV URLs.
// Keep fonts, hero assets and the complete booking flow on localhost.
export function portfolioPreview(html) {
  return withTutoringLinks(html)
    .replace('<head>', '<head>\n  <meta name="robots" content="noindex,nofollow">')
    .replace(/(["'])images\/(?!rojae-mighty-(?:portrait|stony-brook-campus)\.png|favicon\.png)/g, '$1https://rojaemighty.com/images/')
    .replace('href="CVs/', 'href="https://rojaemighty.com/CVs/');
}
