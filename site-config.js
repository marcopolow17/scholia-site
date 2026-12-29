/* Canonical Scholia site constants. HTML mailto links should match contactEmail. */
(function () {
  'use strict';

  var CONTACT_EMAIL = 'marco.poloni@investmentsbymp.com';

  window.ScholiaConfig = {
    contactEmail: CONTACT_EMAIL
  };
  window.CONTACT_EMAIL = CONTACT_EMAIL;

  function mailtoHref(existing) {
    var query = '';
    var href = existing || '';
    var q = href.indexOf('?');
    if (q !== -1) query = href.slice(q);
    return 'mailto:' + CONTACT_EMAIL + query;
  }

  function replaceEmailText(el) {
    var nodes = el.childNodes;
    var i;
    for (i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.nodeType === 3) {
        node.nodeValue = node.nodeValue.replace(
          /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
          CONTACT_EMAIL
        );
      } else if (node.nodeType === 1) {
        replaceEmailText(node);
      }
    }
  }

  function bindContact() {
    document.querySelectorAll('a[data-contact]').forEach(function (a) {
      a.setAttribute('href', mailtoHref(a.getAttribute('href')));
      var text = (a.textContent || '').trim();
      if (/^[^\s]+@[^\s]+$/.test(text) && a.children.length === 0) {
        a.textContent = CONTACT_EMAIL;
      } else if (text.indexOf('@') !== -1) {
        replaceEmailText(a);
      }
    });
    document.querySelectorAll('[data-contact-email]').forEach(function (el) {
      if (el.tagName === 'A') {
        el.setAttribute('href', mailtoHref(el.getAttribute('href')));
      }
      if ((el.textContent || '').indexOf('@') !== -1 && el.children.length === 0) {
        el.textContent = CONTACT_EMAIL;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindContact);
  } else {
    bindContact();
  }
})();
