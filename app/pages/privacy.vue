<template>
  <section class="privacy-page">
    <h1>Privacy</h1>
    <p>This page explains what stays in your browser, what the self-hosted analytics and error-reporting services receive, and what is never collected. It is a plain description of how the game works, not a legal certification.</p>

    <h2>What stays in your browser</h2>
    <p>Your profile callsign, preset avatar choice, sound/music volumes, reduced-motion and quality settings, and your local scores are stored only in this browser's localStorage under keys beginning with <code>tank-game:v1:</code>. They are not uploaded to this site or to any third party. You can clear them at any time by clearing site data for this domain.</p>
    <p>The game itself runs entirely in your browser. There are no accounts, no sign-in, no ads and no game-play server.</p>
    <p>After an initial successful online visit, the site may register a same-origin PWA service worker that caches the app shell, game JavaScript, models and textures in the browser so the game can be opened again offline. This cache is separate from localStorage profile, settings and scores. The service worker and its cache are updated as deploys become available, and <strong>update prompts do not reload a live run automatically</strong>. The browser may evict cached files when storage is low or site data is cleared. The PWA cache may be removed by clearing this site's data in your browser. Umami scripts, analytics/error requests, profile data, callsigns, avatars and scores are not added to the offline cache.</p>

    <h2>Analytics</h2>
    <p>When configured by the site operator, this site uses self-hosted <strong>Umami</strong> analytics to count page views and a short allowlisted list of game events: <code>run_started</code>, <code>phase_reached</code>, <code>run_ended</code>, <code>game_load_failed</code>, <code>how_to_play_opened</code> and <code>credits_viewed</code>. Game events carry only coarse values such as quality (<code>high</code>/<code>low</code>), a phase id/index and the win/run-over outcome. Umami is cookieless and does not create personal profiles; this site does not use Umami identify calls, session replay or cross-site tracking. Analytics requests are optional and blocking them does not affect the game.</p>

    <h2>Error reports</h2>
    <p>When configured by the site operator, the self-hosted <strong>Umami</strong> tracker also captures unexpected technical errors (uncaught exceptions, unhandled promise rejections and errors our code reports explicitly). Reports contain the error name, message and stack trace, the page path, browser/operating system/device, release and environment labels, a short area tag (for example <code>game-load</code>) and Umami's generated visit/session identifiers used to group occurrences. Before sending, the client strips URL query strings and hashes, redacts email addresses and authentication tokens, and keeps only allowlisted technical fields. Profile data, callsigns, avatars, local scores, saved settings and free text are never included in error reports. Umami shows stack traces as the browser reports them (source maps are not uploaded). Error reporting is optional and a blocked or unavailable endpoint never breaks the game.</p>

    <h2>Hosting and services</h2>
    <p>The static game site is delivered through <strong>Cloudflare Workers Static Assets</strong>, a third-party hosting and content-delivery service operated by Cloudflare, Inc. Cloudflare may process standard technical request data (such as IP address, user agent, requested URL and security/performance logs) to deliver and protect the site under Cloudflare's terms. Analytics and error reports run only when the site operator configures both a valid Umami script URL and a website ID. When configured, they are sent to the operator's self-hosted <strong>Umami</strong> instance rather than to a third-party cloud analytics or error-tracking service; that server's access logs may likewise include standard technical request data. Invalid or empty Umami configuration disables analytics and error reporting.</p>

    <h2>What is never collected</h2>
    <ul>
      <li>No accounts, names you type, camera images or photo avatars.</li>
      <li>No callsigns, preset avatars, scores, run ids or localStorage contents.</li>
      <li>No advertising identifiers, cross-site tracking pixels or session recordings.</li>
      <li>No free-text input from the game.</li>
    </ul>

    <h2>Retention and contact</h2>
    <p>The operator keeps aggregate page/event counts and scrubbed technical error reports only as long as needed to operate and improve the game; no fixed retention period is configured by default. Questions or requests about this deployment can be sent to the project maintainer through the repository at <a href="https://github.com/luc122c/tank-game" target="_blank" rel="noopener noreferrer">github.com/luc122c/tank-game</a>.</p>
  </section>
</template>
