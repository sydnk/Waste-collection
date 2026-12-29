(function () {
  const auth = window.EcoTrackAuth;
  const api = window.EcoTrackAPI;
  const offlineQueueKey = 'ecotrack_offline_status_updates';

  function renderNavigation() {
    const host = document.querySelector('[data-site-nav]');
    if (!host) return;
    host.innerHTML = `
      <nav class="navbar" id="navbar">
        <div class="nav-container">
          <a href="../index.html" class="nav-logo"><i class="fas fa-leaf" aria-hidden="true"></i><span>EcoTrack<span class="highlight">UG</span></span></a>
          <ul class="nav-links" id="navLinks">
            <li><a href="../index.html">Home</a></li>
            <li><a href="features.html">Features</a></li>
            <li><a href="how-it-works.html">How It Works</a></li>
            <li><a href="main-app.html">Portals</a></li>
            <li><a href="benefits.html">Benefits</a></li>
            <li><a href="about.html">About</a></li>
            <li><a href="contact.html">Contact</a></li>
          </ul>
          <div class="nav-actions">
            <a href="login.html" class="btn btn-outline">Login</a>
            <a href="register.html" class="btn btn-primary">Get Started</a>
          </div>
          <button class="hamburger" id="hamburger" type="button" aria-label="Toggle navigation" aria-expanded="false">
            <span></span><span></span><span></span>
          </button>
        </div>
      </nav>`;
    const nav = host.querySelector('#navbar');
    const links = host.querySelector('#navLinks');
    const toggle = host.querySelector('#hamburger');
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('active');
      toggle.classList.toggle('active', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
    links.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        links.classList.remove('active');
        toggle.classList.remove('active');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
    if (auth.getToken()) {
      const signOut = makeText('button', 'btn btn-outline', 'Sign out');
      signOut.type = 'button';
      signOut.addEventListener('click', () => {
        auth.clearToken();
        window.location.href = '../index.html';
      });
      nav.querySelector('.nav-actions').appendChild(signOut);
    }
    window.addEventListener('scroll', () => nav.classList.toggle('scrolled', window.scrollY > 50));
  }

  function renderFooter() {
    if (document.querySelector('.footer')) return;
    const footer = document.createElement('footer');
    footer.className = 'footer';
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand">
            <a href="../index.html" class="nav-logo"><i class="fas fa-leaf" aria-hidden="true"></i><span>EcoTrack<span class="highlight">UG</span></span></a>
            <p>Smart waste management for Nakawa Division, Kampala. AI-powered, community-driven, and built for a cleaner Uganda.</p>
            <div class="social-links" aria-label="Social media">
              <a href="#" aria-label="Facebook"><i class="fab fa-facebook-f"></i></a>
              <a href="#" aria-label="Twitter"><i class="fab fa-twitter"></i></a>
              <a href="#" aria-label="Instagram"><i class="fab fa-instagram"></i></a>
              <a href="#" aria-label="LinkedIn"><i class="fab fa-linkedin-in"></i></a>
            </div>
          </div>
          <div class="footer-links"><h4>Quick Links</h4><ul>
            <li><a href="login.html">Login</a></li><li><a href="register.html">Register</a></li>
            <li><a href="resident-portal.html">Resident Portal</a></li><li><a href="collector-app.html">Collector App</a></li>
            <li><a href="kcca-oversight.html">KCCA Dashboard</a></li>
          </ul></div>
          <div class="footer-links"><h4>Features</h4><ul>
            <li><a href="ai-classification.html">AI Classification</a></li><li><a href="request-pickup.html">Request Pickup</a></li>
            <li><a href="report-missed.html">Report Missed</a></li><li><a href="sorting-instructions.html">Sorting Guide</a></li>
            <li><a href="ai-audit.html">AI Audit</a></li>
          </ul></div>
          <div class="footer-links"><h4>Resources</h4><ul>
            <li><a href="about.html">About Us</a></li><li><a href="contact.html">Contact</a></li>
            <li><a href="benefits.html">Benefits</a></li><li><a href="how-it-works.html">How It Works</a></li>
            <li><a href="http://127.0.0.1:8000/docs">API Docs</a></li>
          </ul></div>
        </div>
        <div class="footer-bottom"><p>&copy; 2026 EcoTrack UG — Group 30, Nakawa Division, Kampala. All rights reserved.</p></div>
      </div>`;
    document.body.appendChild(footer);
  }

  function statusNode(form) {
    let node = form.querySelector('.page-status');
    if (!node) {
      node = document.createElement('p');
      node.className = 'page-status';
      node.setAttribute('role', 'status');
      form.appendChild(node);
    }
    return node;
  }

  function showStatus(node, message, state) {
    if (!node) return;
    node.textContent = message;
    if (state) node.dataset.state = state;
    else delete node.dataset.state;
  }

  function readForm(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  function redirectForRole(role) {
    const destinations = {
      resident: 'resident-portal.html',
      collector: 'collector-app.html',
      organization: 'kcca-oversight.html',
      admin: 'kcca-oversight.html'
    };
    window.location.href = destinations[role] || 'main-app.html';
  }

  function renderEmpty(container, message) {
    const empty = document.createElement('p');
    empty.className = 'page-empty';
    empty.textContent = message;
    container.replaceChildren(empty);
  }

  function makeText(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value;
    return node;
  }

  function queuedUpdates() {
    try {
      return JSON.parse(localStorage.getItem(offlineQueueKey) || '[]');
    } catch (error) {
      throw new Error('Offline update storage is unreadable. Clear the saved sync queue and try again.');
    }
  }

  function saveQueuedUpdates(items) {
    localStorage.setItem(offlineQueueKey, JSON.stringify(items));
  }

  async function sendStatusUpdate(id, nextStatus, message) {
    if (!navigator.onLine) {
      const queue = queuedUpdates();
      queue.push({ id, status: nextStatus, message: message || null });
      saveQueuedUpdates(queue);
      return { queued: true };
    }
    return api.updatePickupStatus(id, nextStatus, message);
  }

  function appendCollectorActions(item, request) {
    const nextByStatus = {
      pending: ['assigned', 'Accept'],
      assigned: ['en_route', 'Start route'],
      en_route: ['arrived', 'Mark arrived'],
      arrived: ['collected', 'Mark collected'],
      issue: ['assigned', 'Resume job']
    };
    const next = nextByStatus[request.status];
    if (!next) return;

    const actions = document.createElement('div');
    actions.className = 'page-list-actions';
    const button = makeText('button', 'btn btn-primary', next[1]);
    button.type = 'button';
    button.dataset.statusUpdate = '';
    button.dataset.requestId = request.id;
    button.dataset.nextStatus = next[0];
    actions.appendChild(button);
    if (['assigned', 'en_route', 'arrived'].includes(request.status)) {
      const issue = makeText('button', 'btn btn-outline', 'Report issue');
      issue.type = 'button';
      issue.dataset.statusUpdate = '';
      issue.dataset.requestId = request.id;
      issue.dataset.nextStatus = 'issue';
      issue.dataset.message = 'Collector reported an issue.';
      actions.appendChild(issue);
    }
    item.appendChild(actions);
  }

  function renderPickups(container, requests, mode) {
    if (!requests.length) {
      renderEmpty(container, 'No pickup requests yet.');
      return;
    }
    const list = document.createElement('ul');
    list.className = 'page-list';
    requests.forEach(request => {
      const item = document.createElement('li');
      item.className = 'page-list-item';
      item.append(
        makeText('strong', '', `${request.waste_category} waste · ${request.address}`),
        makeText('span', 'page-tag', request.status.replaceAll('_', ' ')),
        makeText('p', '', `Scheduled ${new Date(request.scheduled_at).toLocaleString()} · ${request.division}${request.zone ? `, ${request.zone}` : ''}`)
      );
      if (request.resident_name && mode !== 'resident') {
        item.appendChild(makeText('p', '', `Resident: ${request.resident_name} · ${request.resident_phone}`));
      }
      if (mode === 'collector') appendCollectorActions(item, request);
      list.appendChild(item);
    });
    container.replaceChildren(list);
  }

  async function loadPickups(container) {
    renderEmpty(container, 'Loading pickup requests…');
    const requests = await api.listPickups();
    renderPickups(container, requests, container.dataset.pickups || 'resident');
  }

  async function loadProfile(container) {
    const user = await auth.getCurrentUser();
    const values = {
      full_name: user.full_name,
      phone: user.phone,
      email: user.email || '',
      role: user.role,
      division: user.division || '',
      zone: user.zone || '',
      approval_status: user.approval_status
    };
    Object.entries(values).forEach(([name, value]) => {
      const field = container.querySelector(`[name="${name}"]`);
      if (field) field.value = value;
    });
    const details = container.querySelector('[data-profile-summary]');
    if (details) {
      details.textContent = `${user.full_name} · ${user.role} · ${user.approval_status}`;
    }
  }

  async function handleProfileUpdate(form) {
    const fields = readForm(form);
    const response = await auth.updateProfile({
      full_name: fields.full_name,
      phone: fields.phone,
      email: fields.email || null,
      division: fields.division || null,
      zone: fields.zone || null
    });
    showStatus(statusNode(form), 'Profile updated.', 'success');
    const summary = document.querySelector('[data-profile-summary]');
    if (summary) summary.textContent = `${response.full_name} · ${response.role} · ${response.approval_status}`;
  }

  async function loadRequestSelectors(select) {
    const requests = await api.listPickups();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Choose a pickup request';
    select.replaceChildren(placeholder);
    requests.forEach(request => {
      const option = document.createElement('option');
      option.value = request.id;
      option.textContent = `${request.waste_category} · ${request.address} · ${request.status}`;
      select.appendChild(option);
    });
  }

  async function handleMessage(form) {
    const fields = readForm(form);
    if (!fields.request_id) throw new Error('Choose a pickup request first.');
    await api.sendPickupMessage(fields.request_id, fields.body);
    showStatus(statusNode(form), 'Message sent to the other participant.', 'success');
    form.reset();
  }

  async function loadAdminSummary(container) {
    const summary = await api.getAdminSummary();
    container.replaceChildren(
      makeText('p', '', `Pickup requests: ${summary.pickup_count}`),
      makeText('p', '', `Accounts awaiting review: ${summary.pending_accounts}`),
      makeText('p', '', Object.entries(summary.pickups_by_status)
        .map(([status, count]) => `${status.replaceAll('_', ' ')}: ${count}`).join(' · ') || 'No pickup activity yet.')
    );
  }

  async function loadAdminUsers(container) {
    const users = await api.listAdminUsers(container.dataset.approvalStatus || '');
    if (!users.length) {
      renderEmpty(container, 'No accounts match this review filter.');
      return;
    }
    const list = document.createElement('ul');
    list.className = 'page-list';
    users.forEach(user => {
      const item = document.createElement('li');
      item.className = 'page-list-item';
      item.append(
        makeText('strong', '', `${user.full_name} · ${user.role}`),
        makeText('p', '', `${user.phone}${user.email ? ` · ${user.email}` : ''}`),
        makeText('span', 'page-tag', user.approval_status)
      );
      if (user.approval_status === 'pending' && ['collector', 'organization'].includes(user.role)) {
        const actions = document.createElement('div');
        actions.className = 'page-list-actions';
        for (const [decision, label] of [['approved', 'Approve'], ['rejected', 'Reject']]) {
          const button = makeText('button', decision === 'approved' ? 'btn btn-primary' : 'btn btn-outline', label);
          button.type = 'button';
          button.dataset.reviewUser = user.id;
          button.dataset.approvalStatus = decision;
          actions.appendChild(button);
        }
        item.appendChild(actions);
      }
      list.appendChild(item);
    });
    container.replaceChildren(list);
  }

  async function loadAdminPickups(container) {
    const records = await api.listAdminPickups();
    if (!records.length) {
      renderEmpty(container, 'No collection records yet.');
      return;
    }
    const list = document.createElement('ul');
    list.className = 'page-list';
    records.forEach(record => {
      const item = document.createElement('li');
      item.className = 'page-list-item';
      item.append(
        makeText('strong', '', `${record.waste_category} · ${record.resident_name}`),
        makeText('p', '', `${record.address}, ${record.division} · ${record.status}`),
        makeText('p', '', record.predicted_label
          ? `AI: ${record.predicted_label} (${(record.confidence * 100).toFixed(1)}%)`
          : 'No AI prediction recorded for this request.'),
        makeText('small', 'page-muted', `Created ${new Date(record.created_at).toLocaleString()}`)
      );
      list.appendChild(item);
    });
    container.replaceChildren(list);
  }

  async function loadNotifications(container) {
    const notifications = await api.listNotifications();
    if (!notifications.length) {
      renderEmpty(container, 'No notifications yet.');
      return;
    }
    const list = document.createElement('ul');
    list.className = 'page-list';
    notifications.forEach(notification => {
      const item = document.createElement('li');
      item.className = 'page-list-item';
      item.append(
        makeText('strong', '', notification.title),
        makeText('p', '', notification.body),
        makeText('small', 'page-muted', new Date(notification.created_at).toLocaleString())
      );
      list.appendChild(item);
    });
    container.replaceChildren(list);
    await api.markNotificationsRead();
  }

  async function handleLogin(form) {
    const fields = readForm(form);
    const response = await auth.login({
      identity: fields.identity,
      password: fields.password,
      role: fields.role
    });
    auth.saveToken(response.access_token);
    showStatus(statusNode(form), 'Signed in. Opening your dashboard…', 'success');
    redirectForRole(response.user.role);
  }

  async function handleRegistration(form) {
    const fields = readForm(form);
    const payload = {
      full_name: fields.full_name,
      phone: fields.phone,
      email: fields.email || null,
      password: fields.password,
      role: fields.role,
      division: fields.division || null,
      zone: fields.zone || null,
      cooperative_name: fields.cooperative_name || null,
      vehicle_type: fields.vehicle_type || null,
      organization_name: fields.organization_name || null,
      job_title: fields.job_title || null,
      access_reason: fields.access_reason || null
    };
    const response = await auth.register(payload);
    showStatus(statusNode(form), `${response.message} Continue to sign in when your account is approved.`, 'success');
    form.reset();
  }

  async function handleClassification(form) {
    const file = form.querySelector('input[type="file"]')?.files?.[0];
    if (!file) throw new Error('Choose a JPEG, PNG, or WebP waste photo first.');
    const result = await api.classifyWaste(file);
    const output = document.querySelector('[data-classification-result]');
    if (output) {
      output.replaceChildren(
        makeText('h2', '', `Suggested category: ${result.waste_category}`),
        makeText('p', '', `Model label: ${result.predicted_label} · Confidence: ${(result.confidence * 100).toFixed(1)}%`),
        makeText('small', 'page-muted', `Model ${result.model_version}`)
      );
      output.hidden = false;
    }
    showStatus(statusNode(form), 'Photo classified successfully.', 'success');
  }

  async function handlePickupCreate(form) {
    const fields = readForm(form);
    const photo = form.querySelector('input[type="file"]')?.files?.[0];
    if (!photo) throw new Error('A waste photo is required to create a pickup request.');
    const scheduledAt = new Date(fields.scheduled_at);
    if (Number.isNaN(scheduledAt.getTime())) throw new Error('Choose a valid pickup date and time.');
    const payload = new FormData();
    payload.append('waste_category', fields.waste_category);
    payload.append('classification_source', fields.classification_source || 'manual');
    payload.append('scheduled_at', scheduledAt.toISOString());
    payload.append('address', fields.address);
    payload.append('division', fields.division);
    payload.append('zone', fields.zone || '');
    payload.append('resident_note', fields.resident_note || '');
    payload.append('photo', photo);
    const response = await api.createPickup(payload);
    showStatus(statusNode(form), `Pickup request created (${response.id}).`, 'success');
    form.reset();
  }

  async function handleMissed(form) {
    const fields = readForm(form);
    if (!fields.request_id) throw new Error('Choose a pickup request first.');
    const response = await api.markPickupMissed(fields.request_id, fields.reason);
    showStatus(statusNode(form), `Pickup marked missed. Current status: ${response.status}.`, 'success');
  }

  async function handleReschedule(form) {
    const fields = readForm(form);
    if (!fields.request_id || !fields.scheduled_at) throw new Error('Choose a pickup and a new time.');
    const response = await api.reschedulePickup(fields.request_id, new Date(fields.scheduled_at).toISOString());
    showStatus(statusNode(form), `Pickup rescheduled. Current status: ${response.status}.`, 'success');
  }

  function renderQueue(container) {
    const items = queuedUpdates();
    container.textContent = '';
    if (!items.length) {
      renderEmpty(container, 'No offline updates waiting to sync.');
      return;
    }
    const list = document.createElement('ul');
    list.className = 'page-list';
    items.forEach(item => {
      const row = document.createElement('li');
      row.className = 'page-list-item';
      row.textContent = `Request ${item.id}: ${item.status.replaceAll('_', ' ')}`;
      list.appendChild(row);
    });
    container.appendChild(list);
  }

  async function syncQueue(container, button) {
    if (!navigator.onLine) throw new Error('This device is offline. Reconnect before syncing.');
    button.disabled = true;
    try {
      const items = queuedUpdates();
      for (let index = 0; index < items.length; index += 1) {
        try {
          const item = items[index];
          await api.updatePickupStatus(item.id, item.status, item.message);
        } catch (error) {
          saveQueuedUpdates(items.slice(index));
          renderQueue(container);
          throw error;
        }
      }
      saveQueuedUpdates([]);
      renderQueue(container);
    } finally {
      button.disabled = false;
    }
  }

  async function handleSubmit(form, handler) {
    const node = statusNode(form);
    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    showStatus(node, 'Working…');
    try {
      await handler(form);
    } catch (error) {
      showStatus(node, error.message || 'The request could not be completed.', 'error');
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  document.querySelectorAll('[data-login-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      handleSubmit(form, handleLogin);
    });
  });
  document.querySelectorAll('[data-register-form]').forEach(form => {
    const roleField = form.querySelector('[name="role"]');
    const updateRoleFields = () => {
      const role = roleField.value;
      form.querySelectorAll('[data-role-extra]').forEach(group => {
        const visible = group.dataset.roleExtra === role;
        group.hidden = !visible;
        group.querySelectorAll('input, textarea, select').forEach(field => {
          field.disabled = !visible;
          field.required = role === 'organization'
            && ['organization_name', 'access_reason'].includes(field.name);
        });
      });
      form.querySelectorAll('[data-role-extra="resident"] [name="division"], [data-role-extra="collector"] [name="division"]').forEach(division => {
        division.required = ['resident', 'collector'].includes(role)
          && division.closest('[data-role-extra]').dataset.roleExtra === role;
      });
      const email = form.querySelector('[name="email"]');
      if (email) email.required = role === 'organization';
      const emailHint = form.querySelector('[data-email-hint]');
      if (emailHint) emailHint.textContent = role === 'organization' ? '(required for organization access)' : '(optional)';
    };
    const requestedRole = new URLSearchParams(window.location.search).get('role');
    if (requestedRole && [...roleField.options].some(option => option.value === requestedRole)) {
      roleField.value = requestedRole;
    }
    roleField.addEventListener('change', updateRoleFields);
    updateRoleFields();
    form.addEventListener('submit', event => {
      event.preventDefault();
      handleSubmit(form, handleRegistration);
    });
  });
  document.querySelectorAll('[data-classify-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      handleSubmit(form, handleClassification);
    });
  });
  document.querySelectorAll('[data-pickup-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      handleSubmit(form, handlePickupCreate);
    });
  });
  document.querySelectorAll('[data-missed-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      handleSubmit(form, handleMissed);
    });
  });
  document.querySelectorAll('[data-reschedule-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      handleSubmit(form, handleReschedule);
    });
  });
  document.querySelectorAll('[data-profile-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      handleSubmit(form, handleProfileUpdate);
    });
  });
  document.querySelectorAll('[data-message-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      handleSubmit(form, handleMessage);
    });
  });
  document.querySelectorAll('[data-pickups]').forEach(container => {
    loadPickups(container).catch(error => renderEmpty(container, error.message));
  });
  document.querySelectorAll('[data-profile]').forEach(container => {
    loadProfile(container).catch(error => showStatus(container.querySelector('.page-status'), error.message, 'error'));
  });
  document.querySelectorAll('[data-notifications]').forEach(container => {
    loadNotifications(container).catch(error => renderEmpty(container, error.message));
  });
  document.querySelectorAll('[data-request-select]').forEach(select => {
    loadRequestSelectors(select).catch(error => {
      const form = select.closest('form');
      showStatus(form && statusNode(form), error.message, 'error');
    });
  });
  document.querySelectorAll('[data-admin-summary]').forEach(container => {
    loadAdminSummary(container).catch(error => renderEmpty(container, error.message));
  });
  document.querySelectorAll('[data-admin-users]').forEach(container => {
    loadAdminUsers(container).catch(error => renderEmpty(container, error.message));
  });
  document.querySelectorAll('[data-admin-pickups]').forEach(container => {
    loadAdminPickups(container).catch(error => renderEmpty(container, error.message));
  });
  document.querySelectorAll('[data-offline-queue]').forEach(renderQueue);
  const networkStatus = document.getElementById('network-status');
  if (networkStatus) {
    const updateNetworkStatus = () => {
      networkStatus.textContent = navigator.onLine ? 'Online' : 'Offline';
      networkStatus.dataset.state = navigator.onLine ? 'success' : 'error';
    };
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);
    updateNetworkStatus();
  }
  document.querySelectorAll('[data-sync-queue]').forEach(button => {
    button.addEventListener('click', () => {
      const container = document.querySelector('[data-offline-queue]');
      const node = document.querySelector('.page-status');
      syncQueue(container, button)
        .then(() => showStatus(node, 'Offline updates synced.', 'success'))
        .catch(error => showStatus(node, error.message, 'error'));
    });
  });
  document.addEventListener('click', event => {
    const reviewButton = event.target.closest('[data-review-user]');
    if (reviewButton) {
      reviewButton.disabled = true;
      api.updateUserApproval(reviewButton.dataset.reviewUser, reviewButton.dataset.approvalStatus)
        .then(() => loadAdminUsers(reviewButton.closest('[data-admin-users]')))
        .catch(error => showStatus(document.querySelector('.page-status'), error.message, 'error'))
        .finally(() => { reviewButton.disabled = false; });
      return;
    }
    const button = event.target.closest('[data-status-update]');
    if (!button) return;
    button.disabled = true;
    const node = button.closest('.page-list-item').querySelector('.page-status') || statusNode(button.closest('.page-list-item'));
    sendStatusUpdate(button.dataset.requestId, button.dataset.nextStatus, button.dataset.message)
      .then(result => {
        showStatus(node, result.queued ? 'Saved for sync when the connection returns.' : `Pickup updated to ${result.status}.`, 'success');
        if (!result.queued) loadPickups(button.closest('[data-pickups]') || document.querySelector('[data-pickups]'));
      })
      .catch(error => showStatus(node, error.message, 'error'))
      .finally(() => { button.disabled = false; });
  });

  renderNavigation();
  renderFooter();
})();
