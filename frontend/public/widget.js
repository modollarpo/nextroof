(function () {
  try {
    var scripts = document.getElementsByTagName('script');
    var script = null;
    for (var i = 0; i < scripts.length; i++) {
      if (/\/widget\.js(\?|$)/.test(scripts[i].getAttribute('src') || '')) {
        script = scripts[i];
        break;
      }
    }
    if (!script) return;

    var agencyId = script.getAttribute('data-agency');
    if (!agencyId) return;

    var config = {};
    try {
      config = JSON.parse(script.getAttribute('data-config') || '{}');
    } catch (e) { /* ignore malformed config */ }

    var params = ['widget=properties'];
    if (config.limit) params.push('limit=' + encodeURIComponent(config.limit));
    if (config.primaryColor) params.push('theme=' + encodeURIComponent(config.primaryColor));
    if (config.token) params.push('token=' + encodeURIComponent(config.token));

    var frame = document.createElement('iframe');
    frame.src = '/w/' + encodeURIComponent(agencyId) + '?' + params.join('&');
    frame.width = '100%';
    frame.frameBorder = '0';
    frame.scrolling = 'no';
    frame.style.border = '0';
    frame.style.display = 'block';
    frame.style.width = '100%';
    frame.style.maxWidth = config.maxWidth || '540px';
    frame.style.height = config.height || '640px';
    frame.style.overflow = 'hidden';
    frame.setAttribute('title', config.title || 'Properties widget');
    frame.setAttribute('loading', 'lazy');

    var container = document.createElement('div');
    container.appendChild(frame);

    script.parentNode.insertBefore(container, script.nextSibling);
  } catch (e) { /* never break the host page */ }
})();