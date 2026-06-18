# BigQuery Release Notes Tracker

A premium web application built using **Python Flask** on the backend and **plain vanilla HTML, CSS, and JavaScript** on the frontend. It fetches, parses, and displays the Google Cloud BigQuery RSS/Atom release notes feed, offering filters, live search, and interactive Twitter sharing capabilities.

## Features

- **Granular Feed Parsing**: Unlike basic RSS readers that show entire daily lists as one blob, this application splits daily updates by their type (e.g., *Feature*, *Announcement*, *Issue*, *Deprecation*) so you can interact with individual, specific updates.
- **Dynamic Filters & Live Search**: Sidebar categories are dynamically generated based on the active feed contents. You can filter by categories (e.g., Features only) and run real-time search across date, category, and text content.
- **Visual Toggle**: Toggle between responsive grid-card views and standard list layouts.
- **Smart Tweet Draft Builder**: 
  - Every update card features a **Tweet** action that launches a polished, live-preview modal. You can edit the text and check characters (max 280) before posting directly to X (Twitter).
  - Cards also feature a **Copy Draft** button that copies the pre-formatted tweet text to your clipboard.
- **Selection-Based Tweeting**: Highlight any text on the screen, and a floating action banner will pop up allowing you to instantly generate a tweet containing your selected quote, the release date, official link, and hashtags.
- **Intelligent Caching**: Keeps memory cache of feed entries for 5 minutes to ensure fast response times and prevent rate limits, while supporting forced manual refresh.

## File Structure

- [app.py](file:///Users/mac/agy-cli-projects/app.py): Flask application containing XML/Atom parsers, tag cleaning, SSL-bypass fallbacks for local dev, caching layer, and API routes.
- [templates/index.html](file:///Users/mac/agy-cli-projects/templates/index.html): HTML page featuring glassmorphic designs, floating background glows, layout toggles, stats card, search/filter controls, and the tweet modal drawer.
- [static/style.css](file:///Users/mac/agy-cli-projects/static/style.css): Vanilla CSS containing styles for modern dark themes, custom HSL categories, animations, transition timing, grids, flex containers, and modal layouts.
- [static/app.js](file:///Users/mac/agy-cli-projects/static/app.js): Core frontend controller handling DOM binding, network fetch, filter state, clipboard copying, character tracking, and selection-listening.

## How to Run

1. Make sure you are inside the directory:
   ```bash
   cd /Users/mac/agy-cli-projects
   ```
2. Activate the virtual environment:
   ```bash
   source venv/bin/activate
   ```
3. Run the Flask application:
   ```bash
   python3 app.py
   ```
4. Open your browser and navigate to `http://127.0.0.1:5000`.
