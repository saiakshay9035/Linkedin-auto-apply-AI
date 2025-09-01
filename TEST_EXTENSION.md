# AutoApply AI - Testing Guide

## How to Test the Extension

### 1. Installation
1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (top right toggle)
3. Click "Load unpacked"
4. Select the AutoApplyLinkedIn folder
5. Extension should appear in toolbar

### 2. Basic Functionality Test

#### Test Resume Upload:
1. Click the AutoApply AI extension icon
2. Click "📄 Click to upload your resume (PDF)"
3. Select any PDF file
4. Should show "Resume Uploaded ✅" with extracted name

#### Test LinkedIn Integration:
1. Go to any LinkedIn job page: `https://www.linkedin.com/jobs/view/[job-id]`
2. You should see a blue "🤖 AutoApply AI" button on the page
3. Click the extension icon - should show job information
4. Click "Analyze Job" - should show match score and cover letter

#### Test Batch Apply:
1. Go to LinkedIn job search results: `https://www.linkedin.com/jobs/search/`
2. Make sure you see multiple job listings
3. Click extension icon → "Batch Apply"
4. Should scan and attempt to apply to Easy Apply jobs

### 3. Troubleshooting

#### Extension not loading:
- Check console for errors: F12 → Console tab
- Reload extension: chrome://extensions/ → reload button
- Check manifest.json syntax

#### Content script not working:
- Make sure you're on linkedin.com/jobs/*
- Check if LinkedIn changed their HTML structure
- Look for console errors on LinkedIn page

#### Job extraction failing:
- LinkedIn frequently changes their selectors
- Check browser console for "Job extracted:" messages
- Try refreshing the LinkedIn page

#### Batch apply not working:
- Make sure you're on job search results page
- Look for "Easy Apply" jobs specifically
- LinkedIn may have rate limiting

### 4. Debug Console Messages

Look for these messages in browser console:

**Content Script (LinkedIn page):**
- "AutoApply AI content script loaded on LinkedIn"
- "✅ Job extracted successfully:"
- "🚀 Starting batch apply process..."

**Popup Script:**
- "AutoApply AI popup loaded"
- "File selected: [filename]"
- "Resume processed: [data]"

### 5. Common Issues & Fixes

#### Issue: "No jobs found on this page"
**Fix:** Make sure you're on linkedin.com/jobs/search/ with actual job listings

#### Issue: Job title shows "Job Title Not Found"
**Fix:** LinkedIn changed selectors. Update the titleSelectors array in content.js

#### Issue: Batch apply finds 0 jobs
**Fix:** Check if you're logged into LinkedIn and on search results page

#### Issue: Applications not submitting
**Fix:** LinkedIn's Easy Apply flow may have changed. Check modal handling code.

### 6. Testing URLs

**Good LinkedIn URLs for testing:**
- Job page: `https://www.linkedin.com/jobs/view/3234567890/`
- Search results: `https://www.linkedin.com/jobs/search/?keywords=software%20engineer`
- Easy Apply search: `https://www.linkedin.com/jobs/search/?f_AL=true&keywords=developer`

**Bad URLs (won't work):**
- `https://www.linkedin.com/feed/` (not jobs)
- `https://www.linkedin.com/` (homepage)
- `https://www.linkedin.com/in/profile/` (profile page)

### 7. Expected Behavior

**Resume Upload:**
- Accepts PDF files only
- Extracts basic info (name from filename)
- Stores data locally
- Shows confirmation

**Job Analysis:**
- Extracts job title, company, description
- Calculates match score (30-95%)
- Generates personalized cover letter
- Shows results in alert

**Batch Apply:**
- Scans up to 5 jobs for safety
- Only applies to "Easy Apply" jobs
- Shows progress and results
- Adds delays to avoid detection

### 8. Performance Notes

- Extension processes max 5 jobs in batch mode
- 3-second delays between applications
- Local storage only (no external APIs)
- Works offline after resume upload

### 9. Security & Privacy

- All data stored locally in browser
- No external server communication
- Resume content never leaves device
- Uses LinkedIn's existing apply system

## Quick Test Checklist

- [ ] Extension loads without errors
- [ ] Can upload PDF resume
- [ ] Blue button appears on LinkedIn job pages
- [ ] Job info extracts correctly
- [ ] Match score calculates (30-95%)
- [ ] Cover letter generates
- [ ] Batch apply finds jobs on search page
- [ ] Easy Apply modal handling works
- [ ] No console errors during operation

## Need Help?

If the extension isn't working:
1. Check browser console for errors
2. Verify you're on correct LinkedIn URLs
3. Try refreshing LinkedIn page
4. Reload the extension
5. Test with different job listings