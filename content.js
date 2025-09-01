// AutoApply AI Content Script for LinkedIn
console.log('🤖 AutoApply AI content script loaded on LinkedIn');
console.log('Current URL:', window.location.href);

let currentJob = null;
let isInitialized = false;

// Check if we're on a job-related page
function isJobPage() {
    const url = window.location.href;
    return url.includes('/jobs/') ||
        url.includes('/jobs/view/') ||
        url.includes('/jobs/collections/') ||
        url.includes('/jobs/search/');
}

// Initialize when page is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
} else {
    initialize();
}

function initialize() {
    if (isInitialized) return;

    // Only initialize on job pages
    if (!isJobPage()) {
        console.log('❌ Not on a job page, skipping initialization');
        return;
    }

    isInitialized = true;
    console.log('🚀 Initializing AutoApply AI on job page...');

    // Extract job info with multiple attempts
    setTimeout(extractJobInfo, 1000);
    setTimeout(extractJobInfo, 3000);
    setTimeout(extractJobInfo, 5000);

    // Add AutoApply button
    setTimeout(addAutoApplyButton, 2000);

    // Set up periodic checks
    setInterval(() => {
        if (!document.querySelector('.autoapply-btn')) {
            addAutoApplyButton();
        }
        if (!currentJob || currentJob.title === 'Job Title Not Found') {
            extractJobInfo();
        }
    }, 5000);
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('Message received:', request.action);

    switch (request.action) {
        case 'getJobInfo':
            extractJobInfo();
            sendResponse({ job: currentJob });
            break;

        case 'batchApply':
            performBatchApply().then(result => {
                sendResponse(result);
            });
            return true; // Keep message channel open

        default:
            sendResponse({ error: 'Unknown action' });
    }
});

function extractJobInfo() {
    try {
        console.log('🔍 Extracting job info from LinkedIn page...');
        console.log('Current URL:', window.location.href);

        // Enhanced job title extraction - looking at your screenshot
        let title = 'Job Title Not Found';
        const titleSelectors = [
            // From your screenshot, I can see the job title structure
            'h1',
            '.job-details h1',
            '.jobs-unified-top-card__job-title h1',
            '.job-details-jobs-unified-top-card__job-title h1',
            'h1.t-24',
            'h1.jobs-unified-top-card__job-title',
            '.jobs-search__job-details--container h1',
            // Fallback selectors
            '[data-test-id="job-title"]',
            '.job-title',
            'h2'
        ];

        console.log('🔍 Trying to find job title...');

        // Debug: log all h1 elements
        const allH1s = document.querySelectorAll('h1');
        console.log('Found H1 elements:', allH1s.length);
        allH1s.forEach((h1, index) => {
            console.log(`H1 ${index}:`, h1.textContent.trim());
        });

        for (const selector of titleSelectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent.trim().length > 3) {
                const text = element.textContent.trim();
                // Filter out non-job titles
                if (!text.includes('LinkedIn') && !text.includes('Profile') && text.length < 150) {
                    title = text;
                    console.log('Found job title:', title);
                    break;
                }
            }
        }

        // Enhanced company name extraction
        let company = 'Company Not Found';
        const companySelectors = [
            '.job-details-jobs-unified-top-card__company-name a',
            '.jobs-unified-top-card__company-name a',
            '.job-details-jobs-unified-top-card__company-name',
            '.jobs-unified-top-card__company-name',
            'a[data-control-name="job_details_topcard_company_url"]',
            '.job-details-jobs-unified-top-card__primary-description-container .jobs-unified-top-card__company-name',
            'a[href*="/company/"]'
        ];

        for (const selector of companySelectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent.trim().length > 0) {
                company = element.textContent.trim();
                console.log('Found company:', company);
                break;
            }
        }

        // Enhanced job description extraction
        let description = '';
        const descSelectors = [
            '.jobs-description-content__text',
            '.jobs-box__html-content',
            '.jobs-description__text',
            '.job-details-jobs-unified-top-card__job-description',
            '.jobs-description-content',
            '.jobs-description',
            'div[data-job-id] .jobs-description-content__text',
            '.jobs-description-content__text--stretch'
        ];

        for (const selector of descSelectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent.trim().length > 50) {
                description = element.textContent.trim();
                console.log('Found job description:', description.substring(0, 100) + '...');
                break;
            }
        }

        // Get location
        let location = 'Location Not Found';
        const locationSelectors = [
            '.job-details-jobs-unified-top-card__primary-description-container .tvm__text',
            '.jobs-unified-top-card__bullet',
            '.job-details-jobs-unified-top-card__bullet'
        ];

        for (const selector of locationSelectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent.includes(',')) {
                location = element.textContent.trim();
                break;
            }
        }

        currentJob = {
            title: title,
            company: company,
            description: description,
            location: location,
            url: window.location.href,
            extractedAt: new Date().toISOString()
        };

        console.log('✅ Job extracted successfully:', {
            title: currentJob.title,
            company: currentJob.company,
            descriptionLength: currentJob.description.length,
            location: currentJob.location
        });

    } catch (error) {
        console.error('❌ Error extracting job info:', error);
        currentJob = {
            title: 'Error extracting job',
            company: 'Unknown',
            description: 'Could not extract job description',
            location: 'Unknown',
            url: window.location.href,
            extractedAt: new Date().toISOString()
        };
    }
}

function addAutoApplyButton() {
    // Remove existing button
    const existingBtn = document.querySelector('.autoapply-btn');
    if (existingBtn) existingBtn.remove();

    // Create button
    const button = document.createElement('button');
    button.className = 'autoapply-btn';
    button.innerHTML = '🤖 AutoApply AI';
    button.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 9999;
        background: #0073b1;
        color: white;
        border: none;
        padding: 10px 15px;
        border-radius: 5px;
        cursor: pointer;
        font-weight: bold;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
    `;

    button.addEventListener('click', () => {
        if (currentJob) {
            alert(`AutoApply AI\n\nJob: ${currentJob.title}\nCompany: ${currentJob.company}\n\nClick the extension icon to upload your resume and apply!`);
        } else {
            alert('AutoApply AI\n\nClick the extension icon to get started!');
        }
    });

    document.body.appendChild(button);
    console.log('AutoApply button added');
}

async function performBatchApply() {
    try {
        console.log('🚀 Starting batch apply process...');

        // Enhanced job card selectors for different LinkedIn layouts including collections page
        const jobCardSelectors = [
            // Collections page selectors (from your screenshot)
            '.scaffold-layout__list-container li',
            '.jobs-search-results__list-item',
            '.scaffold-layout__list li',
            // Standard search results selectors
            '.job-card-container',
            '.job-card-list',
            '[data-job-id]',
            '.jobs-search-results-list .jobs-search-results__list-item',
            // Fallback selectors
            'li[data-occludable-job-id]',
            '.job-card',
            '[class*="job-card"]'
        ];

        console.log('🔍 Looking for job cards on page type:', window.location.href.includes('collections') ? 'Collections' : 'Search Results');

        let jobCards = [];
        for (const selector of jobCardSelectors) {
            jobCards = document.querySelectorAll(selector);
            if (jobCards.length > 0) {
                console.log(`✅ Found ${jobCards.length} job cards using selector: ${selector}`);
                break;
            }
        }

        if (jobCards.length === 0) {
            // Try alternative approach - look for any elements with job-related classes
            jobCards = document.querySelectorAll('[class*="job-card"], [class*="jobs-search"], [data-job-id]');
            console.log(`Fallback: Found ${jobCards.length} potential job elements`);
        }

        if (jobCards.length === 0) {
            return {
                success: false,
                error: 'No jobs found on this page. Make sure you\'re on LinkedIn job search results page (linkedin.com/jobs/search/).'
            };
        }

        let applied = 0;
        let skipped = 0;
        let processed = 0;
        const maxJobs = Math.min(jobCards.length, 5); // Limit to 5 jobs for safety

        console.log(`📋 Processing ${maxJobs} jobs out of ${jobCards.length} found...`);

        // Process each job card
        for (let i = 0; i < maxJobs; i++) {
            const jobCard = jobCards[i];
            processed++;

            try {
                console.log(`\n--- Processing job ${processed}/${maxJobs} ---`);

                // Enhanced job info extraction from card - updated for collections page
                const titleSelectors = [
                    // Collections page selectors (based on your screenshot)
                    'h3 a',
                    '.job-card-list__title a',
                    'a[data-control-name*="job_title"]',
                    'h3 a[data-control-name="job_search_job_title"]',
                    '.job-card-container__link',
                    '.job-title a',
                    // Fallback selectors
                    'h3',
                    '.job-title'
                ];

                console.log('🔍 Looking for job title in card...');

                let titleElement = null;
                for (const selector of titleSelectors) {
                    titleElement = jobCard.querySelector(selector);
                    if (titleElement) break;
                }

                if (!titleElement) {
                    console.log('❌ No title element found, skipping...');
                    skipped++;
                    continue;
                }

                const jobTitle = titleElement.textContent.trim();

                // Extract company name
                const companySelectors = [
                    '.job-card-container__primary-description',
                    '.job-search-card__subtitle-link',
                    '.job-card-container__company-name',
                    'h4 a[data-control-name*="company"]',
                    '.artdeco-entity-lockup__subtitle'
                ];

                let company = 'Unknown Company';
                for (const selector of companySelectors) {
                    const companyElement = jobCard.querySelector(selector);
                    if (companyElement && companyElement.textContent.trim()) {
                        company = companyElement.textContent.trim();
                        break;
                    }
                }

                console.log(`📄 Job: "${jobTitle}" at ${company}`);

                // Look for Apply buttons (Easy Apply preferred, but also regular Apply)
                const applyButtonSelectors = [
                    'button[aria-label*="Easy Apply"]',
                    'button[data-control-name="job_search_easy_apply"]',
                    '.jobs-apply-button button',
                    'button[aria-label*="Apply"]',
                    'button'
                ];

                let applyButton = null;
                let isEasyApply = false;
                
                // Debug: log all buttons in the job card
                const allButtons = jobCard.querySelectorAll('button');
                console.log(`🔍 Found ${allButtons.length} buttons in job card:`);
                allButtons.forEach((btn, index) => {
                    console.log(`  Button ${index}: "${btn.textContent.trim()}" (classes: ${btn.className})`);
                });
                
                // First try to find Easy Apply buttons
                for (const selector of applyButtonSelectors) {
                    const buttons = jobCard.querySelectorAll(selector);
                    for (const btn of buttons) {
                        const btnText = btn.textContent.trim().toLowerCase();
                        if (btnText.includes('easy apply')) {
                            applyButton = btn;
                            isEasyApply = true;
                            console.log('✅ Found Easy Apply button:', btn.textContent.trim());
                            break;
                        }
                    }
                    if (applyButton) break;
                }
                
                // If no Easy Apply found, look for regular Apply buttons
                if (!applyButton) {
                    const buttons = jobCard.querySelectorAll('button');
                    for (const btn of buttons) {
                        const btnText = btn.textContent.trim().toLowerCase();
                        if (btnText === 'apply' || btnText.includes('apply')) {
                            applyButton = btn;
                            isEasyApply = false;
                            console.log('⚠️ Found regular Apply button (not Easy Apply)');
                            break;
                        }
                    }
                }

                if (applyButton && !applyButton.disabled) {
                    console.log(isEasyApply ? '✅ Found Easy Apply button, clicking...' : '⚠️ Found regular Apply button, clicking...');

                    // Scroll button into view
                    applyButton.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    await new Promise(resolve => setTimeout(resolve, 500));

                    // Click the apply button
                    applyButton.click();

                    // Wait for modal to appear
                    await new Promise(resolve => setTimeout(resolve, 2000));

                    // Try to handle the Easy Apply modal
                    const modalHandled = await handleEasyApplyModal(jobTitle);

                    if (modalHandled) {
                        applied++;
                        console.log(`✅ Successfully applied to: ${jobTitle}`);
                    } else {
                        skipped++;
                        console.log(`⚠️ Could not complete application for: ${jobTitle}`);
                    }

                    // Wait between applications to avoid rate limiting
                    await new Promise(resolve => setTimeout(resolve, 3000));

                } else {
                    console.log(`❌ No Easy Apply button found for: ${jobTitle}`);
                    skipped++;
                }

            } catch (error) {
                console.error(`❌ Error processing job ${processed}:`, error);
                skipped++;
            }
        }

        console.log(`\n🎉 Batch apply completed!`);
        console.log(`📊 Results: ${applied} applied, ${skipped} skipped, ${processed} total processed`);

        return {
            success: true,
            found: jobCards.length,
            processed: processed,
            applied: applied,
            skipped: skipped
        };

    } catch (error) {
        console.error('❌ Batch apply error:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

async function handleEasyApplyModal(jobTitle) {
    try {
        console.log('🔄 Handling Easy Apply modal...');

        // Wait for modal to fully load
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Look for the Easy Apply modal
        const modal = document.querySelector('.jobs-easy-apply-modal, [data-test-modal-id="easy-apply-modal"]');
        if (!modal) {
            console.log('❌ Easy Apply modal not found');
            return false;
        }

        console.log('✅ Easy Apply modal found');

        // Look for submit/next button
        const submitSelectors = [
            'button[aria-label*="Submit application"]',
            'button[data-control-name="continue_unify"]',
            'button[aria-label*="Continue"]',
            'button[aria-label*="Next"]',
            '.jobs-easy-apply-form-actions button[type="submit"]',
            '.jobs-easy-apply-modal button:contains("Submit")',
            '.jobs-easy-apply-modal button:contains("Apply")'
        ];

        let submitButton = null;
        for (const selector of submitSelectors) {
            if (selector.includes(':contains')) {
                const buttons = modal.querySelectorAll('button');
                for (const btn of buttons) {
                    if (btn.textContent.includes('Submit') || btn.textContent.includes('Apply')) {
                        submitButton = btn;
                        break;
                    }
                }
            } else {
                submitButton = modal.querySelector(selector);
            }
            if (submitButton && !submitButton.disabled) break;
        }

        if (submitButton && !submitButton.disabled) {
            console.log('✅ Found submit button, clicking...');
            submitButton.click();

            // Wait for submission
            await new Promise(resolve => setTimeout(resolve, 2000));

            // Check if application was successful
            const successIndicators = [
                '.jobs-easy-apply-confirmation',
                '[data-test-modal-id="easy-apply-confirmation-modal"]',
                '.artdeco-inline-feedback--success'
            ];

            for (const selector of successIndicators) {
                if (document.querySelector(selector)) {
                    console.log('✅ Application submitted successfully!');

                    // Close confirmation modal if present
                    const closeButton = document.querySelector('.jobs-easy-apply-confirmation button, [aria-label*="Dismiss"]');
                    if (closeButton) {
                        closeButton.click();
                    }

                    return true;
                }
            }

            console.log('⚠️ Application may have been submitted, but no confirmation found');
            return true;

        } else {
            console.log('❌ No enabled submit button found in modal');

            // Try to close the modal
            const closeButton = modal.querySelector('button[aria-label*="Dismiss"], .artdeco-modal__dismiss');
            if (closeButton) {
                closeButton.click();
            }

            return false;
        }

    } catch (error) {
        console.error('❌ Error handling Easy Apply modal:', error);
        return false;
    }
}

// Monitor for page changes
let lastUrl = window.location.href;
setInterval(() => {
    if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        console.log('Page changed, extracting new job info...');
        setTimeout(extractJobInfo, 2000);
    }
}, 2000);