// App State
let releaseNotes = [];
let filteredNotes = [];
let currentCategory = 'all';
let searchQuery = '';
let currentLayout = 'grid'; // grid or list
let selectedTextForTweet = '';
let selectedTextLink = '';

// DOM Elements
const feedGrid = document.getElementById('feed-grid');
const feedLoader = document.getElementById('feed-loader');
const feedEmpty = document.getElementById('feed-empty');
const feedError = document.getElementById('feed-error');
const errorMessage = document.getElementById('error-message');
const totalUpdatesCount = document.getElementById('total-updates-count');
const lastUpdatedTime = document.getElementById('last-updated-time');
const searchInput = document.getElementById('search-input');
const refreshBtn = document.getElementById('refresh-btn');
const retryBtn = document.getElementById('retry-btn');
const categoryFilters = document.getElementById('category-filters');
const layoutGrid = document.getElementById('layout-grid');
const layoutList = document.getElementById('layout-list');
const selectionToast = document.getElementById('selection-toast');
const tweetSelectionBtn = document.getElementById('tweet-selection-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCount = document.getElementById('char-count');
const tweetPreviewText = document.getElementById('tweet-preview-text');
const publishTweetBtn = document.getElementById('publish-tweet-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');
const closeModalBtn = document.getElementById('close-modal-btn');

// Category Style Map
const categoryStyles = {
    'feature': { rgb: '99, 102, 241', border: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' },
    'deprecation': { rgb: '245, 158, 11', border: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' },
    'issue': { rgb: '239, 68, 68', border: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' },
    'announcement': { rgb: '168, 85, 247', border: 'linear-gradient(135deg, #a855f7 0%, #7c3aed 100%)' },
    'fixed': { rgb: '16, 185, 129', border: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' },
    'changed': { rgb: '6, 182, 212', border: 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)' },
    'default': { rgb: '100, 116, 139', border: 'linear-gradient(135deg, #64748b 0%, #475569 100%)' }
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Search Listener (debounced/live)
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        applyFilters();
    });

    // Layout Toggle
    layoutGrid.addEventListener('click', () => changeLayout('grid'));
    layoutList.addEventListener('click', () => changeLayout('list'));

    // Modal Events
    closeModalBtn.addEventListener('click', hideTweetModal);
    cancelModalBtn.addEventListener('click', hideTweetModal);
    publishTweetBtn.addEventListener('click', publishTweet);
    tweetTextarea.addEventListener('input', updateCharCount);

    // Text Selection Event for Smart Tweet Selection
    document.addEventListener('mouseup', handleTextSelection);
    tweetSelectionBtn.addEventListener('click', handleTweetSelectionClick);
}

// Fetch Release Notes from Backend
async function fetchReleaseNotes(forceRefresh = false) {
    showLoader();
    try {
        const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const data = await response.json();
        releaseNotes = data.items || [];
        
        // Update stats
        totalUpdatesCount.textContent = releaseNotes.length;
        if (data.last_updated) {
            const date = new Date(data.last_updated * 1000);
            lastUpdatedTime.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }

        // Generate Filter Pills dynamically
        renderCategoryFilters();
        
        // Apply initial filters/search and render cards
        applyFilters();
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showError(error.message);
    }
}

// Render the category filters dynamically on the sidebar
function renderCategoryFilters() {
    // Count occurrences of each category type
    const counts = { all: releaseNotes.length };
    releaseNotes.forEach(note => {
        const type = (note.type || 'Update').toLowerCase();
        counts[type] = (counts[type] || 0) + 1;
    });

    // Reset filter container except "All"
    const allPill = categoryFilters.querySelector('[data-category="all"]');
    
    // Update total count on the "All" pill
    let countSpan = allPill.querySelector('.pill-count');
    if (!countSpan) {
        countSpan = document.createElement('span');
        countSpan.className = 'pill-count';
        allPill.appendChild(countSpan);
    }
    countSpan.textContent = counts.all;

    // Clear custom categories
    const customPills = categoryFilters.querySelectorAll('.filter-pill:not([data-category="all"])');
    customPills.forEach(pill => pill.remove());

    // Render other categories alphabetically
    Object.keys(counts).forEach(cat => {
        if (cat === 'all') return;
        
        const pill = document.createElement('button');
        pill.className = `filter-pill ${currentCategory === cat ? 'active' : ''}`;
        pill.setAttribute('data-category', cat);
        
        const style = getCategoryStyle(cat);
        const capitalizedCat = cat.charAt(0).toUpperCase() + cat.slice(1);
        
        pill.innerHTML = `
            <span class="pill-color" style="background: rgb(${style.rgb});"></span>
            ${capitalizedCat}
            <span class="pill-count">${counts[cat]}</span>
        `;
        
        pill.addEventListener('click', () => selectCategory(cat));
        categoryFilters.appendChild(pill);
    });
}

function selectCategory(category) {
    currentCategory = category;
    
    // Update UI active states
    const pills = categoryFilters.querySelectorAll('.filter-pill');
    pills.forEach(pill => {
        if (pill.getAttribute('data-category') === category) {
            pill.classList.add('active');
        } else {
            pill.classList.remove('active');
        }
    });

    applyFilters();
}

// Filter and Search notes
function applyFilters() {
    filteredNotes = releaseNotes.filter(note => {
        const matchesCategory = currentCategory === 'all' || (note.type || '').toLowerCase() === currentCategory;
        
        const matchesSearch = !searchQuery || 
            (note.date && note.date.toLowerCase().includes(searchQuery)) ||
            (note.type && note.type.toLowerCase().includes(searchQuery)) ||
            (note.content && note.content.toLowerCase().includes(searchQuery));
            
        return matchesCategory && matchesSearch;
    });

    renderCards();
}

// Render Note Cards
function renderCards() {
    feedGrid.innerHTML = '';
    
    if (filteredNotes.length === 0) {
        showEmptyState();
        return;
    }

    hideStates();

    filteredNotes.forEach(note => {
        const cat = (note.type || 'Update').toLowerCase();
        const style = getCategoryStyle(cat);
        
        const card = document.createElement('div');
        card.className = 'feed-card';
        card.setAttribute('data-id', note.id);
        
        // Inline custom properties for category colors
        card.style.setProperty('--category-rgb', style.rgb);
        card.style.setProperty('--category-border', style.border);
        
        card.innerHTML = `
            <div class="card-header">
                <span class="card-badge">${note.type}</span>
                <span class="card-date">
                    <i data-lucide="calendar"></i>
                    ${note.date}
                </span>
            </div>
            <div class="card-body">
                ${note.content}
            </div>
            <div class="card-footer">
                <button class="btn btn-card btn-card-tweet" onclick="openTweetModalForCard('${note.id}')">
                    <i data-lucide="twitter"></i> Tweet
                </button>
                <button class="btn btn-card" onclick="copyTweetDraft(this, '${note.id}')">
                    <i data-lucide="copy"></i> Copy Draft
                </button>
            </div>
        `;
        
        feedGrid.appendChild(card);
    });

    // Re-initialize Lucide Icons on dynamic elements
    lucide.createIcons();
}

// Get styles for a category type
function getCategoryStyle(cat) {
    return categoryStyles[cat] || categoryStyles['default'];
}

// Layout Changer
function changeLayout(layout) {
    currentLayout = layout;
    if (layout === 'grid') {
        feedGrid.classList.remove('list-view');
        layoutGrid.classList.add('active');
        layoutList.classList.remove('active');
    } else {
        feedGrid.classList.add('list-view');
        layoutGrid.classList.remove('active');
        layoutList.classList.add('active');
    }
}

// Show/Hide States
function showLoader() {
    feedLoader.classList.remove('hidden');
    feedGrid.classList.add('hidden');
    feedEmpty.classList.add('hidden');
    feedError.classList.add('hidden');
    refreshBtn.classList.add('loading');
}

function showEmptyState() {
    feedLoader.classList.add('hidden');
    feedGrid.classList.add('hidden');
    feedEmpty.classList.remove('hidden');
    feedError.classList.add('hidden');
    refreshBtn.classList.remove('loading');
}

function showError(msg) {
    errorMessage.textContent = msg || 'Something went wrong while fetching updates.';
    feedLoader.classList.add('hidden');
    feedGrid.classList.add('hidden');
    feedEmpty.classList.add('hidden');
    feedError.classList.remove('hidden');
    refreshBtn.classList.remove('loading');
}

function hideStates() {
    feedLoader.classList.add('hidden');
    feedGrid.classList.remove('hidden');
    feedEmpty.classList.add('hidden');
    feedError.classList.add('hidden');
    refreshBtn.classList.remove('loading');
}

// Copy Tweet Draft directly to clipboard
function copyTweetDraft(buttonEl, noteId) {
    const note = releaseNotes.find(n => n.id === noteId);
    if (!note) return;

    navigator.clipboard.writeText(note.tweet_text).then(() => {
        // Show success animation state on button
        const originalContent = buttonEl.innerHTML;
        buttonEl.innerHTML = `<i data-lucide="check" style="color: #10b981;"></i> <span style="color: #10b981;">Copied!</span>`;
        lucide.createIcons();
        
        setTimeout(() => {
            buttonEl.innerHTML = originalContent;
            lucide.createIcons();
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
}

// Tweet Modals
function openTweetModalForCard(noteId) {
    const note = releaseNotes.find(n => n.id === noteId);
    if (!note) return;
    
    showTweetModal(note.tweet_text);
}

function showTweetModal(initialText) {
    tweetTextarea.value = initialText;
    updateCharCount();
    tweetModal.classList.add('show');
    
    // Focus and select end of textarea
    tweetTextarea.focus();
    tweetTextarea.selectionStart = tweetTextarea.selectionEnd = tweetTextarea.value.length;
}

function hideTweetModal() {
    tweetModal.classList.remove('show');
}

function updateCharCount() {
    const length = tweetTextarea.value.length;
    charCount.textContent = length;
    
    // Adjust colors based on char limit
    if (length >= 280) {
        charCount.className = 'char-counter danger';
    } else if (length >= 250) {
        charCount.className = 'char-counter warning';
    } else {
        charCount.className = 'char-counter';
    }

    // Update the visual tweet preview
    // Make links in preview clickable/highlighted
    let previewText = tweetTextarea.value;
    
    // Highlight URLs
    const urlPattern = /(https?:\/\/[^\s]+)/g;
    previewText = previewText.replace(urlPattern, '<span style="color: var(--twitter-color); font-weight: 500;">$1</span>');
    
    // Highlight Hashtags
    const hashPattern = /(#[a-zA-Z0-9_]+)/g;
    previewText = previewText.replace(hashPattern, '<span style="color: var(--twitter-color); font-weight: 500;">$1</span>');
    
    tweetPreviewText.innerHTML = previewText || '<em style="color: var(--text-muted);">Empty tweet</em>';
}

function publishTweet() {
    const tweetText = tweetTextarea.value;
    if (!tweetText) return;
    
    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(shareUrl, '_blank', 'width=550,height=420,toolbar=0,status=0');
    hideTweetModal();
}

// Smart Selection Tweet Feature
function handleTextSelection() {
    // Give browser a split second to set selection state
    setTimeout(() => {
        const selection = window.getSelection();
        const text = selection.toString().trim();
        
        if (text.length > 0) {
            // Find if the selection is inside a release card
            let anchor = selection.anchorNode;
            if (!anchor) return;
            
            let cardElement = null;
            let current = anchor.parentElement;
            
            while (current && current !== document.body) {
                if (current.classList.contains('feed-card')) {
                    cardElement = current;
                    break;
                }
                current = current.parentElement;
            }
            
            if (cardElement) {
                // Get the ID of the note
                const noteId = cardElement.getAttribute('data-id');
                const note = releaseNotes.find(n => n.id === noteId);
                
                if (note) {
                    selectedTextForTweet = text;
                    selectedTextLink = note.link;
                    
                    // Show Selection Toast
                    selectionToast.classList.add('show');
                    return;
                }
            }
        }
        
        // Hide if no valid text selection
        selectionToast.classList.remove('show');
    }, 100);
}

// Trigger tweet modal based on user custom text selection
function handleTweetSelectionClick() {
    if (!selectedTextForTweet) return;
    
    // Build a neat custom tweet selection
    // Limit selected text to ~180 chars to ensure space for tags/link
    let draftText = selectedTextForTweet;
    const maxSelectedTextLen = 170;
    
    if (draftText.length > maxSelectedTextLen) {
        draftText = `"${draftText.substring(0, maxSelectedTextLen)}..."`;
    } else {
        draftText = `"${draftText}"`;
    }
    
    const prefix = "BigQuery Update: ";
    const suffix = ` #BigQuery #GoogleCloud ${selectedTextLink}`;
    
    const fullTweet = `${prefix}${draftText}${suffix}`;
    
    showTweetModal(fullTweet);
    
    // Hide the toast
    selectionToast.classList.remove('show');
    
    // Clear browser selection
    window.getSelection().removeAllRanges();
}
