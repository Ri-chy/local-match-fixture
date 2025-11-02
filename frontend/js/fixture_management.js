// Fixture Management JavaScript - Connected to Backend APIs
const API_BASE_URL = 'http://localhost:3000/api';

let fixtures = [];
let filteredFixtures = [];
let currentPage = 1;
let itemsPerPage = 25;
let sortColumn = 'scheduled_at';
let sortDirection = 'ASC';
let totalPages = 1;
let totalFixtures = 0;

// Initialize page
document.addEventListener('DOMContentLoaded', function() {
    // Check authentication
    if (!sessionStorage.getItem('userEmail') || sessionStorage.getItem('userRole') !== 'admin') {
        window.location.href = 'login.html';
        return;
    }

    // Set default dates
    const today = new Date();
    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    document.getElementById('startDate').value = today.toISOString().split('T')[0];
    document.getElementById('endDate').value = nextWeek.toISOString().split('T')[0];
    document.getElementById('tournamentStartDate').value = today.toISOString().split('T')[0];

    // Initialize display
    loadFixtures();
    loadStatistics();
    setupEventListeners();
});

// Event listeners
function setupEventListeners() {
    // Search and filters
    document.getElementById('searchFixtures').addEventListener('input', applyFilters);
    document.getElementById('startDate').addEventListener('change', applyFilters);
    document.getElementById('endDate').addEventListener('change', applyFilters);
    document.getElementById('statusFilter').addEventListener('change', applyFilters);
    document.getElementById('clearFiltersBtn').addEventListener('click', clearFilters);

    // Pagination
    document.getElementById('itemsPerPage').addEventListener('change', function() {
        itemsPerPage = parseInt(this.value);
        currentPage = 1;
        loadFixtures();
    });

    document.getElementById('prevPage').addEventListener('click', function() {
        if (currentPage > 1) {
            currentPage--;
            loadFixtures();
        }
    });

    document.getElementById('nextPage').addEventListener('click', function() {
        if (currentPage < totalPages) {
            currentPage++;
            loadFixtures();
        }
    });

    // Modals
    document.getElementById('generateFixturesBtn').addEventListener('click', openGenerateModal);
    document.getElementById('exportFixturesBtn').addEventListener('click', exportFixtures);

    // Edit form
    document.getElementById('editFixtureForm').addEventListener('submit', function(e) {
        e.preventDefault();
        saveFixtureChanges();
    });
}

// API Functions
async function fetchFixtures(params = {}) {
    const token = sessionStorage.getItem('authToken');
    const queryParams = new URLSearchParams({
        page: currentPage,
        limit: itemsPerPage,
        search: params.search || '',
        status: params.status || '',
        startDate: params.startDate || '',
        endDate: params.endDate || '',
        sortBy: sortColumn,
        sortOrder: sortDirection
    });

    try {
        const response = await fetch(`${API_BASE_URL}/fixtures?${queryParams}`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error fetching fixtures:', error);
        showError('Failed to load fixtures. Please try again.');
        return { fixtures: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 1 } };
    }
}

async function fetchStatistics() {
    const token = sessionStorage.getItem('authToken');
    
    try {
        const response = await fetch(`${API_BASE_URL}/fixtures/statistics`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error('Error fetching statistics:', error);
        showError('Failed to load statistics. Please try again.');
        return { total: 0, completed: 0, scheduled: 0, cancelled: 0, venues: 0 };
    }
}

async function fetchTeams() {
    const token = sessionStorage.getItem('authToken');
    
    try {
        const response = await fetch(`${API_BASE_URL}/teams`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error('Error fetching teams:', error);
        showError('Failed to load teams. Please try again.');
        return [];
    }
}

async function fetchReferees() {
    const token = sessionStorage.getItem('authToken');
    
    try {
        const response = await fetch(`${API_BASE_URL}/referees`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error('Error fetching referees:', error);
        showError('Failed to load referees. Please try again.');
        return [];
    }
}

async function fetchActiveVenues() {
    const token = sessionStorage.getItem('authToken');
    try {
        const response = await fetch(`${API_BASE_URL}/venues`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const venues = await response.json();
        // Only active venues
        return (venues || []).filter(v => v.is_active === 1);
    } catch (error) {
        console.error('Error fetching venues:', error);
        showError('Failed to load venues. Please try again.');
        return [];
    }
}

// Load Functions
async function loadFixtures() {
    const search = document.getElementById('searchFixtures').value;
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    const status = document.getElementById('statusFilter').value;

    const data = await fetchFixtures({
        search,
        startDate,
        endDate,
        status
    });

    fixtures = data.fixtures || [];
    totalFixtures = data.pagination.total;
    totalPages = data.pagination.totalPages;
    
    updateResultsCount();
    renderFixtures();
    renderPagination();
}

async function loadStatistics() {
    const stats = await fetchStatistics();
    updateStatistics(stats);
}

// Filter functions
function applyFilters() {
    currentPage = 1;
    loadFixtures();
}

function clearFilters() {
    document.getElementById('searchFixtures').value = '';
    document.getElementById('startDate').value = '';
    document.getElementById('endDate').value = '';
    document.getElementById('statusFilter').value = '';
    
    currentPage = 1;
    loadFixtures();
}

function updateResultsCount() {
    document.getElementById('resultsCount').textContent = `Showing ${totalFixtures} fixtures`;
}

// Sorting
function sortTable(column) {
    if (sortColumn === column) {
        sortDirection = sortDirection === 'ASC' ? 'DESC' : 'ASC';
    } else {
        sortColumn = column;
        sortDirection = 'ASC';
    }

    currentPage = 1;
    loadFixtures();
}

// Render functions
function renderFixtures() {
    // Desktop table
    const tableBody = document.getElementById('fixturesTableBody');
    tableBody.innerHTML = '';

    // Mobile cards
    const cardsContainer = document.getElementById('fixturesCards');
    cardsContainer.innerHTML = '';

    if (fixtures.length === 0) {
        document.getElementById('emptyState').classList.remove('hidden');
        return;
    } else {
        document.getElementById('emptyState').classList.add('hidden');
    }

    fixtures.forEach(fixture => {
        // Desktop row
        const row = document.createElement('tr');
        row.className = 'hover:bg-primary-50 transition-standard';
        row.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap">
                <div class="text-sm font-medium text-text-primary">${formatDate(fixture.scheduled_at)}</div>
                <div class="text-sm text-text-secondary">${formatTime(fixture.scheduled_at)}</div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <div class="flex items-center">
                    <div class="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center mr-3">
                        <span class="text-xs font-medium text-primary">${fixture.home_team.charAt(0)}</span>
                    </div>
                    <div class="text-sm font-medium text-text-primary">${fixture.home_team}</div>
                </div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <div class="flex items-center">
                    <div class="w-8 h-8 bg-secondary-100 rounded-full flex items-center justify-center mr-3">
                        <span class="text-xs font-medium text-secondary">${fixture.away_team.charAt(0)}</span>
                    </div>
                    <div class="text-sm font-medium text-text-primary">${fixture.away_team}</div>
                </div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <div class="text-sm text-text-primary">${fixture.venue || 'TBD'}</div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <div class="text-sm text-text-primary">${fixture.referee_name || 'TBD'}</div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <span class="inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusClass(fixture.status)}">
                    ${fixture.status.charAt(0).toUpperCase() + fixture.status.slice(1)}
                </span>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                <button onclick="editFixture(${fixture.id})" class="text-primary hover:text-primary-600 mr-3 transition-standard">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                </button>
                <button onclick="deleteFixture(${fixture.id})" class="text-error hover:text-error-600 transition-standard">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                    </svg>
                </button>
            </td>
        `;
        tableBody.appendChild(row);

        // Mobile card
        const card = document.createElement('div');
        card.className = 'p-4 hover:bg-primary-50 transition-standard';
        card.innerHTML = `
            <div class="flex items-center justify-between mb-3">
                <div class="flex items-center space-x-3">
                    <div class="text-sm font-medium text-text-primary">${formatDate(fixture.scheduled_at)}</div>
                    <div class="text-sm text-text-secondary">${formatTime(fixture.scheduled_at)}</div>
                </div>
                <span class="inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusClass(fixture.status)}">
                    ${fixture.status.charAt(0).toUpperCase() + fixture.status.slice(1)}
                </span>
            </div>
            
            <div class="flex items-center justify-between mb-3">
                <div class="flex items-center space-x-3">
                    <div class="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                        <span class="text-xs font-medium text-primary">${fixture.home_team.charAt(0)}</span>
                    </div>
                    <span class="text-sm font-medium text-text-primary">${fixture.home_team}</span>
                </div>
                <span class="text-text-secondary text-sm">vs</span>
                <div class="flex items-center space-x-3">
                    <span class="text-sm font-medium text-text-primary">${fixture.away_team}</span>
                    <div class="w-8 h-8 bg-secondary-100 rounded-full flex items-center justify-center">
                        <span class="text-xs font-medium text-secondary">${fixture.away_team.charAt(0)}</span>
                    </div>
                </div>
            </div>
            
            <div class="flex items-center justify-between text-sm text-text-secondary mb-3">
                <div class="flex items-center space-x-1">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                    </svg>
                    <span>${fixture.venue || 'TBD'}</span>
                </div>
                <div class="flex items-center space-x-1">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                    </svg>
                    <span>${fixture.referee_name || 'TBD'}</span>
                </div>
            </div>
            
            <div class="flex justify-end space-x-2">
                <button onclick="editFixture(${fixture.id})" class="p-2 text-primary hover:bg-primary-100 rounded transition-standard">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                </button>
                <button onclick="deleteFixture(${fixture.id})" class="p-2 text-error hover:bg-error-100 rounded transition-standard">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                    </svg>
                </button>
            </div>
        `;
        cardsContainer.appendChild(card);
    });
}

function renderPagination() {
    const pageNumbers = document.getElementById('pageNumbers');
    pageNumbers.innerHTML = '';

    // Previous button state
    document.getElementById('prevPage').disabled = currentPage === 1;
    document.getElementById('nextPage').disabled = currentPage === totalPages;

    // Page numbers
    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
            const button = document.createElement('button');
            button.className = `px-3 py-1 border rounded transition-standard ${
                i === currentPage 
                    ? 'bg-primary text-white border-primary' 
                    : 'border-border hover:bg-primary-50'
            }`;
            button.textContent = i;
            button.onclick = () => {
                currentPage = i;
                loadFixtures();
            };
            pageNumbers.appendChild(button);
        } else if (i === currentPage - 2 || i === currentPage + 2) {
            const span = document.createElement('span');
            span.textContent = '...';
            span.className = 'px-2 text-text-secondary';
            pageNumbers.appendChild(span);
        }
    }
}

// Utility functions
function formatDate(dateTimeString) {
    const date = new Date(dateTimeString);
    return date.toLocaleDateString('en-US', { 
        weekday: 'short', 
        month: 'short', 
        day: 'numeric' 
    });
}

function formatTime(dateTimeString) {
    const date = new Date(dateTimeString);
    return date.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
    });
}

function getStatusClass(status) {
    switch (status) {
        case 'scheduled':
            return 'bg-warning-100 text-warning-800';
        case 'completed':
            return 'bg-success-100 text-success-800';
        case 'cancelled':
            return 'bg-error-100 text-error-800';
        case 'in_progress':
            return 'bg-info-100 text-info-800';
        case 'postponed':
            return 'bg-gray-100 text-gray-800';
        default:
            return 'bg-gray-100 text-gray-800';
    }
}

function updateStatistics(stats) {
    document.getElementById('totalFixtures').textContent = stats.total || 0;
    document.getElementById('completedFixtures').textContent = stats.completed || 0;
    document.getElementById('upcomingFixtures').textContent = stats.scheduled || 0;
    document.getElementById('venuesUsed').textContent = stats.venues || 0;
}

// Modal functions
function openGenerateModal() {
    document.getElementById('generateModal').classList.remove('hidden');
}

function closeGenerateModal() {
    document.getElementById('generateModal').classList.add('hidden');
}

async function generateFixtures() {
    const format = document.getElementById('tournamentFormat').value;
    const startDate = document.getElementById('tournamentStartDate').value;
    const matchDays = Array.from(document.querySelectorAll('input[type="checkbox"]:checked'))
        .filter(cb => ['saturday', 'sunday'].includes(cb.value))
        .map(cb => cb.value);
    const timeSlots = Array.from(document.querySelectorAll('input[type="checkbox"]:checked'))
        .filter(cb => ['09:00', '11:00', '14:00', '16:00'].includes(cb.value))
        .map(cb => cb.value);

    if (matchDays.length === 0 || timeSlots.length === 0) {
        alert('Please select at least one match day and time slot.');
        return;
    }

    const token = sessionStorage.getItem('authToken');
    
    try {
        const response = await fetch(`${API_BASE_URL}/fixtures/generate`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                startDate: startDate,
                intervalDays: 2
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        closeGenerateModal();
        showSuccess(`Successfully generated ${result.inserted || 0} fixtures!`);
        
        // Reload data
        loadFixtures();
        loadStatistics();
        
    } catch (error) {
        console.error('Error generating fixtures:', error);
        showError('Failed to generate fixtures. Please try again.');
    }
}

async function editFixture(id) {
    const token = sessionStorage.getItem('authToken');
    
    try {
        const response = await fetch(`${API_BASE_URL}/fixtures/${id}`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const fixture = await response.json();
        
        // Load teams, referees, and active venues for dropdowns
        const [teams, referees, venues] = await Promise.all([fetchTeams(), fetchReferees(), fetchActiveVenues()]);
        
        // Populate edit form
        document.getElementById('editFixtureId').value = fixture.id;
        document.getElementById('editDate').value = fixture.scheduled_at.split('T')[0];
        document.getElementById('editTime').value = fixture.scheduled_at.split('T')[1].substring(0, 5);
        document.getElementById('editStatus').value = fixture.status;
        
        // Populate venue dropdown from active venues
        const venueSelect = document.getElementById('editVenue');
        venueSelect.innerHTML = '<option value="">Select Venue</option>';
        venues.forEach(v => {
            const option = document.createElement('option');
            option.value = v.name;
            option.textContent = v.name + (v.location ? ` (${v.location})` : '');
            option.selected = v.name === fixture.venue;
            venueSelect.appendChild(option);
        });
        
        // Populate referee dropdown
        const refereeSelect = document.getElementById('editReferee');
        refereeSelect.innerHTML = '<option value="">Select Referee</option>';
        referees.forEach(referee => {
            const option = document.createElement('option');
            option.value = referee.id;
            option.textContent = referee.name;
            option.selected = referee.name === fixture.referee_name;
            refereeSelect.appendChild(option);
        });

        document.getElementById('editModal').classList.remove('hidden');
        
    } catch (error) {
        console.error('Error loading fixture:', error);
        showError('Failed to load fixture details. Please try again.');
    }
}

function closeEditModal() {
    document.getElementById('editModal').classList.add('hidden');
}

async function saveFixtureChanges() {
    const id = document.getElementById('editFixtureId').value;
    const date = document.getElementById('editDate').value;
    const time = document.getElementById('editTime').value;
    const venue = document.getElementById('editVenue').value;
    const refereeId = document.getElementById('editReferee').value;
    const status = document.getElementById('editStatus').value;

    const scheduledAt = new Date(date + 'T' + time).toISOString();
    const token = sessionStorage.getItem('authToken');
    
    try {
        const response = await fetch(`${API_BASE_URL}/fixtures/${id}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                scheduled_at: scheduledAt,
                venue: venue,
                status: status,
                referee_id: refereeId || null
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        closeEditModal();
        showSuccess('Fixture updated successfully!');
        
        // Reload data
        loadFixtures();
        loadStatistics();
        
    } catch (error) {
        console.error('Error updating fixture:', error);
        showError('Failed to update fixture. Please try again.');
    }
}

async function deleteFixture(id) {
    if (!confirm('Are you sure you want to delete this fixture?')) {
        return;
    }

    const token = sessionStorage.getItem('authToken');
    
    try {
        const response = await fetch(`${API_BASE_URL}/fixtures/${id}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        showSuccess('Fixture deleted successfully!');
        
        // Reload data
        loadFixtures();
        loadStatistics();
        
    } catch (error) {
        console.error('Error deleting fixture:', error);
        showError('Failed to delete fixture. Please try again.');
    }
}

function exportFixtures() {
    const csvContent = "data:text/csv;charset=utf-8," 
        + "Date,Time,Home Team,Away Team,Venue,Referee,Status\n"
        + fixtures.map(f => {
            const date = new Date(f.scheduled_at);
            const dateStr = date.toLocaleDateString();
            const timeStr = date.toLocaleTimeString();
            return `${dateStr},${timeStr},${f.home_team},${f.away_team},${f.venue || 'TBD'},${f.referee_name || 'TBD'},${f.status}`;
        }).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "fixtures.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Utility functions for notifications
function showSuccess(message) {
    // Simple alert for now - could be replaced with a proper notification system
    alert(message);
}

function showError(message) {
    // Simple alert for now - could be replaced with a proper notification system
    alert(message);
}

function logout() {
    if (confirm('Are you sure you want to logout?')) {
        sessionStorage.clear();
        window.location.href = 'login.html';
    }
}