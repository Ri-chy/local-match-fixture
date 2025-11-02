  // Tab functionality
  const tabButtons = document.querySelectorAll('.tab-button');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(button => {
      button.addEventListener('click', () => {
          const targetTab = button.getAttribute('data-tab');
          
          // Remove active class from all buttons and contents
          tabButtons.forEach(btn => {
              btn.classList.remove('active', 'border-primary', 'text-primary');
              btn.classList.add('border-transparent', 'text-text-secondary');
          });
          tabContents.forEach(content => content.classList.add('hidden'));
          
          // Add active class to clicked button and show corresponding content
          button.classList.add('active', 'border-primary', 'text-primary');
          button.classList.remove('border-transparent', 'text-text-secondary');
          document.getElementById(targetTab).classList.remove('hidden');
      });
  });

  // Initialize first tab as active
  document.querySelector('.tab-button[data-tab="activities"]').classList.add('border-primary', 'text-primary');
  document.querySelector('.tab-button[data-tab="activities"]').classList.remove('border-transparent', 'text-text-secondary');

 // Quick action functions
 async function generateFixtures() {
     const button = event.target.closest('button');
     const originalContent = button.innerHTML;
     button.disabled = true;
     button.innerHTML = `
         <div class="flex items-center p-4 bg-accent-50 rounded-lg">
             <div class="w-10 h-10 bg-accent rounded-lg flex items-center justify-center mr-3">
                 <svg class="w-5 h-5 text-white animate-spin" fill="none" viewBox="0 0 24 24">
                     <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                     <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                 </svg>
             </div>
             <div>
                 <p class="font-medium text-text-primary">Generating...</p>
                 <p class="text-sm text-text-secondary">Please wait</p>
             </div>
         </div>
     `;
    try {
        const res = await fetch('http://localhost:3000/api/fixtures/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || 'Failed');
        }
        const data = await res.json();
        showNotification(`Generated ${data.inserted || 0} fixtures`, 'success');
    } catch (e) {
         showNotification('Failed to generate fixtures', 'error');
     } finally {
         button.disabled = false;
         button.innerHTML = originalContent;
         await loadDashboardData();
     }
 }

 async function manageVenues() {
     const modal = document.getElementById('venuesModal');
     if (!modal) return;
     modal.classList.remove('hidden');
     modal.classList.add('flex');
     // Prevent background scroll when modal is open
     document.body.style.overflow = 'hidden';
     await loadVenues();
 }

 function closeVenuesModal() {
     const modal = document.getElementById('venuesModal');
     if (!modal) return;
     modal.classList.add('hidden');
     modal.classList.remove('flex');
     // Re-enable background scroll
     document.body.style.overflow = '';
     clearVenueForm();
 }

 function clearVenueForm() {
     const fields = ['venueName','venueLocation','venueCapacity','venueSurface'];
     fields.forEach(id => {
         const el = document.getElementById(id);
         if (el) el.value = '';
     });
     const act = document.getElementById('venueActive');
     if (act) act.checked = true;
     // Remove edit marker
     const saveBtn = document.querySelector('#venuesModal button[onclick="saveVenue()"]');
     if (saveBtn) saveBtn.dataset.editingId = '';
 }

 async function loadVenues() {
     const list = document.getElementById('venuesList');
     if (!list) return;
     list.innerHTML = '<tr><td class="py-4 text-sm text-text-secondary" colspan="5">Loading venues...</td></tr>';
     try {
         const res = await fetch('http://localhost:3000/api/venues');
         const venues = await res.json();
         if (!Array.isArray(venues) || venues.length === 0) {
             list.innerHTML = '<tr><td class="py-4 text-sm text-text-secondary" colspan="5">No venues yet. Add one above.</td></tr>';
             return;
         }
         list.innerHTML = '';
         venues.forEach(v => {
             const row = document.createElement('tr');
             row.innerHTML = `
                 <td class="py-2 pr-4 font-medium">${v.name}${v.is_active ? '' : ' <span class="text-xs text-text-secondary">(inactive)</span>'}</td>
                 <td class="py-2 pr-4">${v.location || ''}</td>
                 <td class="py-2 pr-4">${v.capacity ?? ''}</td>
                 <td class="py-2 pr-4">${v.surface || ''}</td>
                 <td class="py-2">
                   <button class="text-primary mr-3" onclick='editVenue(${JSON.stringify(v).replace(/'/g, "&#39;")})'>Edit</button>
                   <button class="text-error" onclick="deleteVenue(${v.id})">Delete</button>
                 </td>`;
             list.appendChild(row);
         });
     } catch (e) {
         list.innerHTML = '<tr><td class="py-4 text-sm text-error" colspan="5">Failed to load venues.</td></tr>';
     }
 }

 function editVenue(venue) {
     try {
         document.getElementById('venueName').value = venue.name || '';
         document.getElementById('venueLocation').value = venue.location || '';
         document.getElementById('venueCapacity').value = venue.capacity ?? '';
         document.getElementById('venueSurface').value = venue.surface || '';
         document.getElementById('venueActive').checked = !!venue.is_active;
         const saveBtn = document.querySelector('#venuesModal button[onclick="saveVenue()"]');
         if (saveBtn) saveBtn.dataset.editingId = String(venue.id);
     } catch {}
 }

 async function saveVenue() {
     const name = document.getElementById('venueName').value.trim();
     const location = document.getElementById('venueLocation').value.trim();
     const capacityVal = document.getElementById('venueCapacity').value;
     const capacity = capacityVal === '' ? null : Number(capacityVal);
     const surface = document.getElementById('venueSurface').value.trim();
     const is_active = document.getElementById('venueActive').checked ? 1 : 0;
     if (!name) {
         showNotification('Venue name is required', 'warning');
         return;
     }
     const saveBtn = document.querySelector('#venuesModal button[onclick="saveVenue()"]');
     const editingId = saveBtn && saveBtn.dataset.editingId ? parseInt(saveBtn.dataset.editingId, 10) : null;
     try {
         const res = await fetch(`http://localhost:3000/api/venues${editingId ? '/' + editingId : ''}` , {
             method: editingId ? 'PUT' : 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ name, location, capacity, surface, is_active })
         });
         if (!res.ok) {
             const err = await res.json().catch(() => ({}));
             throw new Error(err.error || 'Failed to save venue');
         }
         showNotification(editingId ? 'Venue updated' : 'Venue created', 'success');
         clearVenueForm();
         await loadVenues();
         await loadDashboardData();
     } catch (e) {
         showNotification(e.message || 'Failed to save venue', 'error');
     }
 }

 async function deleteVenue(id) {
     if (!confirm('Delete this venue?')) return;
     try {
         const res = await fetch(`http://localhost:3000/api/venues/${id}`, { method: 'DELETE' });
         if (!res.ok) throw new Error('Failed to delete');
         showNotification('Venue deleted', 'success');
         await loadVenues();
         await loadDashboardData();
     } catch (e) {
         showNotification('Failed to delete venue', 'error');
     }
 }

  // Logout functionality
  document.getElementById('logoutBtn').addEventListener('click', function() {
      if (confirm('Are you sure you want to logout?')) {
          // Clear session storage
          sessionStorage.clear();
          
          // Redirect to login
          window.location.href = 'login.html';
      }
  });

  // Check authentication
  function checkAuth() {
      const userEmail = sessionStorage.getItem('userEmail');
      const userRole = sessionStorage.getItem('userRole');
      
      if (!userEmail || userRole !== 'admin') {
          window.location.href = 'login.html';
          return;
      }
  }

  // Load metrics from backend
  async function loadMetrics() {
      try {
          const res = await fetch('http://localhost:3000/api/dashboard/metrics');
          const data = await res.json();
          document.getElementById('metricTotalTeams').textContent = data.totalTeams ?? 0;
          document.getElementById('metricTotalFixtures').textContent = data.totalFixtures ?? 0;
          document.getElementById('metricPendingFixtures').textContent = `${data.pendingFixtures ?? 0} pending`;
          document.getElementById('metricCompletedMatches').textContent = data.completedMatches ?? 0;
          const percent = data.totalFixtures ? Math.round(((data.completedMatches || 0) / data.totalFixtures) * 100) : 0;
          document.getElementById('metricCompletedPercent').textContent = `${percent}% complete`;
          document.getElementById('metricActiveReferees').textContent = data.activeReferees ?? 0;
          document.getElementById('metricRefereesNote').textContent = data.activeReferees ? 'All available' : 'No referees';
      } catch (e) {
          console.error(e);
          showNotification('Failed to load metrics', 'error');
      }
  }

  async function loadRecentActivities() {
      try {
          const res = await fetch('http://localhost:3000/api/dashboard/recent-activities');
          const items = await res.json();
          const container = document.getElementById('recentActivities');
          container.innerHTML = '';
          if (!Array.isArray(items) || items.length === 0) {
              container.innerHTML = '<p class="text-sm text-text-secondary">No recent activities</p>';
              return;
          }
          items.forEach((a) => {
              const div = document.createElement('div');
              div.className = 'flex items-start space-x-3';
              div.innerHTML = `
                  <div class="w-2 h-2 bg-primary rounded-full mt-2"></div>
                  <div class="flex-1">
                      <p class="text-sm text-text-primary">
                          <span class="font-medium">${a.action || 'Activity'}</span> ${a.entity ? 'on ' + a.entity : ''}
                      </p>
                      <p class="text-xs text-text-secondary">${new Date(a.created_at).toLocaleString()}</p>
                  </div>`;
              container.appendChild(div);
          });
      } catch (e) {
          console.error(e);
          showNotification('Failed to load activities', 'error');
      }
  }

  async function loadUpcomingFixtures() {
      try {
          const res = await fetch('http://localhost:3000/api/dashboard/upcoming-fixtures');
          const fixtures = await res.json();
          const container = document.getElementById('upcomingFixtures');
          container.innerHTML = '';
          if (!Array.isArray(fixtures) || fixtures.length === 0) {
              container.innerHTML = '<p class="text-sm text-text-secondary">No upcoming fixtures</p>';
              return;
          }
          fixtures.forEach((f) => {
              const when = new Date(f.scheduled_at).toLocaleString();
              const card = document.createElement('div');
              card.className = 'border border-border rounded-lg p-4';
              card.innerHTML = `
                  <div class="flex items-center justify-between mb-2">
                      <h4 class="font-medium text-text-primary">${f.home_team} vs ${f.away_team}</h4>
                      <span class="text-sm text-text-secondary">${when}</span>
                  </div>
                  <div class="flex items-center text-sm text-text-secondary">
                      <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                      </svg>
                      ${f.venue || 'TBD'} • Referee: ${f.referee_name || 'TBD'}
                  </div>`;
              container.appendChild(card);
          });
      } catch (e) {
          console.error(e);
          showNotification('Failed to load fixtures', 'error');
      }
  }

  async function loadStandings() {
      try {
          const res = await fetch('http://localhost:3000/api/dashboard/standings');
          const rows = await res.json();
          const container = document.getElementById('standingsList');
          container.innerHTML = '';
          if (!Array.isArray(rows) || rows.length === 0) {
              container.innerHTML = '<p class="text-sm text-text-secondary">Standings not available</p>';
              return;
          }
          rows.forEach((row, idx) => {
              const item = document.createElement('div');
              item.className = 'flex items-center justify-between';
              const badgeColor = idx === 0 ? 'bg-success' : idx === 1 ? 'bg-primary' : idx === 2 ? 'bg-accent' : 'bg-text-secondary';
              item.innerHTML = `
                  <div class="flex items-center">
                      <span class="w-6 h-6 ${badgeColor} text-white text-xs font-bold rounded-full flex items-center justify-center mr-3">${idx + 1}</span>
                      <span class="font-medium text-text-primary">${row.team_name}</span>
                  </div>
                  <div class="text-right">
                      <p class="font-bold text-text-primary">${row.points}</p>
                      <p class="text-xs text-text-secondary">${row.won}W ${row.drawn}D ${row.lost}L</p>
                  </div>`;
              container.appendChild(item);
          });
      } catch (e) {
          console.error(e);
          showNotification('Failed to load standings', 'error');
      }
  }

  async function loadDashboardData() {
      await Promise.all([loadMetrics(), loadRecentActivities(), loadUpcomingFixtures(), loadStandings()]);
      const now = new Date();
      const timeString = now.toLocaleString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      const el = document.getElementById('lastUpdatedText');
      if (el) el.textContent = `Last updated: ${timeString}`;
  }

  // Initialize
  document.addEventListener('DOMContentLoaded', function() {
      checkAuth();
      loadDashboardData();
      setInterval(loadDashboardData, 30000);

      // Header nav: Teams -> show teams list inline
      const navTeams = document.getElementById('navTeams');
      if (navTeams) {
          navTeams.addEventListener('click', async (e) => {
              e.preventDefault();
              await showTeamsSection();
          });
      }

      // Header nav: Referees -> show referees list inline
      const navRefs = document.getElementById('navReferees');
      if (navRefs) {
          navRefs.addEventListener('click', async (e) => {
              e.preventDefault();
              await showRefereesSection();
          });
      }
  });

  // Mobile menu toggle (if needed)
  function toggleMobileMenu() {
      // Implementation for mobile menu toggle
      console.log('Mobile menu toggle');
  }

  // Notification handling
  function showNotification(message, type = 'info') {
      // Create notification element
      const notification = document.createElement('div');
      notification.className = `fixed top-4 right-4 p-4 rounded-lg shadow-lg z-50 ${
          type === 'success' ? 'bg-success text-white' :
          type === 'error' ? 'bg-error text-white' :
          type === 'warning' ? 'bg-warning text-white' :
          'bg-primary text-white'
      }`;
      notification.textContent = message;
      
      document.body.appendChild(notification);
      
      // Remove after 3 seconds
      setTimeout(() => {
          notification.remove();
      }, 3000);
  }

  // Auto-refresh data every 5 minutes
  setInterval(loadDashboardData, 300000);

  // Assign referees quick action
  async function assignReferees() {
      const button = event && event.target ? event.target.closest('button') : null;
      let originalHTML = null;
      if (button) {
          originalHTML = button.innerHTML;
          button.disabled = true;
          button.innerHTML = `
              <div class="flex items-center p-4 bg-success-50 rounded-lg">
                  <div class="w-10 h-10 bg-success rounded-lg flex items-center justify-center mr-3">
                      <svg class="w-5 h-5 text-white animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                  </div>
                  <div>
                      <p class="font-medium text-text-primary">Assigning referees...</p>
                      <p class="text-sm text-text-secondary">Please wait</p>
                  </div>
              </div>`;
      }
      try {
          const res = await fetch('http://localhost:3000/api/admin/assign-referees', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' }
          });
          if (!res.ok) {
              const err = await res.json().catch(() => ({}));
              throw new Error(err.error || 'Failed to assign referees');
          }
          const data = await res.json();
          const msg = data.assigned
              ? `Assigned referees to ${data.assigned}/${data.totalUnassigned} fixtures`
              : 'No unassigned fixtures found';
          showNotification(msg, 'success');
      } catch (e) {
          showNotification(e.message || 'Failed to assign referees', 'error');
      } finally {
          if (button) {
              button.disabled = false;
              button.innerHTML = originalHTML;
          }
          await loadDashboardData();
      }
  }

  // Helpers to toggle sections
  function hideInlineSections() {
      const teamsSec = document.getElementById('teamsSection');
      const refsSec = document.getElementById('refereesSection');
      if (teamsSec) teamsSec.classList.add('hidden');
      if (refsSec) refsSec.classList.add('hidden');
  }

  async function showTeamsSection() {
      hideInlineSections();
      const sec = document.getElementById('teamsSection');
      const list = document.getElementById('teamsList');
      const navTeams = document.getElementById('navTeams');
      const navRefs = document.getElementById('navReferees');
      if (!sec || !list) return;
      sec.classList.remove('hidden');
      if (navTeams) navTeams.classList.add('text-primary');
      if (navRefs) navRefs.classList.remove('text-primary');
      list.innerHTML = '<tr><td class="py-4 text-sm text-text-secondary" colspan="3">Loading teams...</td></tr>';
      try {
          const res = await fetch('http://localhost:3000/api/admin/teams');
          const teams = await res.json();
          if (!Array.isArray(teams) || teams.length === 0) {
              list.innerHTML = '<tr><td class="py-4 text-sm text-text-secondary" colspan="3">No teams registered yet.</td></tr>';
              return;
          }
          list.innerHTML = '';
          teams.forEach(t => {
              const row = document.createElement('tr');
              row.innerHTML = `
                  <td class="py-2 pr-4 font-medium">${t.name}</td>
                  <td class="py-2 pr-4">${t.home_ground || 'N/A'}</td>
                  <td class="py-2">${t.founded_year || ''}</td>
              `;
              list.appendChild(row);
          });
      } catch (e) {
          list.innerHTML = '<tr><td class="py-4 text-sm text-error" colspan="3">Failed to load teams.</td></tr>';
      }
  }

  async function showRefereesSection() {
      hideInlineSections();
      const sec = document.getElementById('refereesSection');
      const list = document.getElementById('refereesList');
      const navTeams = document.getElementById('navTeams');
      const navRefs = document.getElementById('navReferees');
      if (!sec || !list) return;
      sec.classList.remove('hidden');
      if (navRefs) navRefs.classList.add('text-primary');
      if (navTeams) navTeams.classList.remove('text-primary');
      list.innerHTML = '<tr><td class="py-4 text-sm text-text-secondary" colspan="3">Loading referees...</td></tr>';
      try {
          const res = await fetch('http://localhost:3000/api/admin/referees');
          const refs = await res.json();
          if (!Array.isArray(refs) || refs.length === 0) {
              list.innerHTML = '<tr><td class="py-4 text-sm text-text-secondary" colspan="3">No referees registered yet.</td></tr>';
              return;
          }
          list.innerHTML = '';
          refs.forEach(r => {
              const row = document.createElement('tr');
              row.innerHTML = `
                  <td class="py-2 pr-4 font-medium">${r.full_name}</td>
                  <td class="py-2 pr-4">${r.email}</td>
                  <td class="py-2">${r.license_number || ''}</td>
              `;
              list.appendChild(row);
          });
      } catch (e) {
          list.innerHTML = '<tr><td class="py-4 text-sm text-error" colspan="3">Failed to load referees.</td></tr>';
      }
  }