import re
import ssl
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for feed items to avoid hitting Google docs on every refresh
cache = {
    'items': [],
    'last_updated': 0
}
CACHE_DURATION_SECS = 300  # 5 minutes

def clean_html_tags(html_text):
    """Strip HTML tags and normalize spaces to create clean plain text."""
    # Remove HTML tags
    clean = re.compile('<.*?>')
    text = re.sub(clean, '', html_text)
    # Replace HTML entities
    text = text.replace('&nbsp;', ' ')
    text = text.replace('&amp;', '&')
    text = text.replace('&lt;', '<')
    text = text.replace('&gt;', '>')
    text = text.replace('&quot;', '"')
    text = text.replace('&#39;', "'")
    # Normalize whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_feed_content(xml_string):
    """Parse XML feed content and split entries into individual updates."""
    root = ET.fromstring(xml_string)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    entries = root.findall('atom:entry', ns)
    
    parsed_items = []
    
    for entry in entries:
        title = entry.find('atom:title', ns)
        date_str = title.text.strip() if title is not None else "Unknown Date"
        
        updated = entry.find('atom:updated', ns)
        updated_str = updated.text.strip() if updated is not None else ""
        
        link_el = entry.find('atom:link', ns)
        link = link_el.attrib.get('href', '') if link_el is not None else ''
        
        content_el = entry.find('atom:content', ns)
        content = content_el.text if content_el is not None else ''
        
        # Release notes entries contain sections separated by h3 tags
        h3_matches = list(re.finditer(r'<h3>(.*?)</h3>', content))
        
        if not h3_matches:
            # Fallback if no <h3> tags are found
            plain_text = clean_html_tags(content)
            item_id = f"{updated_str}_0" if updated_str else f"{hash(content)}_0"
            parsed_items.append({
                'id': item_id,
                'date': date_str,
                'updated': updated_str,
                'link': link,
                'type': 'Update',
                'content': content,
                'tweet_text': f"BigQuery Update ({date_str}): {plain_text}"
            })
            continue
            
        for idx, match in enumerate(h3_matches):
            section_type = match.group(1).strip()
            start_idx = match.end()
            end_idx = h3_matches[idx+1].start() if idx + 1 < len(h3_matches) else len(content)
            section_html = content[start_idx:end_idx].strip()
            
            plain_text = clean_html_tags(section_html)
            
            # Format tweet text, e.g. "BigQuery [Feature] (June 15, 2026): Use Gemini Cloud Assist..."
            # Twitter limit is 280. Let's make sure the tweet fits:
            # Prefix: "BigQuery [Feature] (June 15, 2026): " -> ~40-50 chars
            # Suffix: " #BigQuery #GoogleCloud LINK" -> ~90-100 chars
            # So the body text should be truncated to ~120-130 chars to be safe.
            prefix = f"BigQuery [{section_type}] ({date_str}): "
            hashtag_suffix = " #BigQuery #GoogleCloud"
            
            # Calculate remaining space for text, leaving room for a link (Twitter counts all links as 23 chars)
            # Max chars: 280
            # Link cost: 23 chars
            # Ellipsis and space: 4 chars
            # Hashtags: 23 chars
            # Prefix: len(prefix)
            max_body_len = 280 - 23 - 4 - len(hashtag_suffix) - len(prefix)
            
            if len(plain_text) > max_body_len:
                body_text = plain_text[:max_body_len].rstrip() + "..."
            else:
                body_text = plain_text
                
            tweet_text = f"{prefix}{body_text}{hashtag_suffix} {link}"
            
            item_id = f"{updated_str}_{idx}" if updated_str else f"{hash(section_html)}_{idx}"
            
            parsed_items.append({
                'id': item_id,
                'date': date_str,
                'updated': updated_str,
                'link': link,
                'type': section_type,
                'content': section_html,
                'tweet_text': tweet_text
            })
            
    return parsed_items

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    if not force_refresh and cache['items'] and (current_time - cache['last_updated'] < CACHE_DURATION_SECS):
        return jsonify({
            'source': 'cache',
            'last_updated': cache['last_updated'],
            'items': cache['items']
        })
        
    try:
        # Fetch RSS feed
        # Try normal verification, fallback to unverified if SSL validation fails
        try:
            response = requests.get(FEED_URL, headers={'User-Agent': 'BigQueryReleaseNotesViewer/1.0'}, timeout=10)
            response.raise_for_status()
            xml_data = response.text
        except requests.exceptions.SSLError:
            # Fallback bypass verification (useful for local mac environments with cert issues)
            response = requests.get(FEED_URL, headers={'User-Agent': 'BigQueryReleaseNotesViewer/1.0'}, timeout=10, verify=False)
            response.raise_for_status()
            xml_data = response.text
            
        items = parse_feed_content(xml_data)
        
        # Update cache
        cache['items'] = items
        cache['last_updated'] = current_time
        
        return jsonify({
            'source': 'network',
            'last_updated': current_time,
            'items': items
        })
    except Exception as e:
        # If network fetch fails, try to return cache even if expired
        if cache['items']:
            return jsonify({
                'source': 'cache_fallback_error',
                'error': str(e),
                'last_updated': cache['last_updated'],
                'items': cache['items']
            }), 200
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
