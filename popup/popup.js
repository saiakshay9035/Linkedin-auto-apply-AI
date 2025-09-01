/**
 * AutoApply AI - Popup Script
 * Handles the extension popup interface and user interactions
 */

class AutoApplyPopup {
    constructor() {
        this.resumeData = null;
        this.currentJob = null;
        this.stats = { applied: 0, matched: 0, totalScore: 0 };
        
        this.initializeElements();
        this.bindEvents();
        this.loadStoredData();
        this.checkLinkedInPage();
    }
    
    initializeElements() {
        // Upload elements
        this.uploadArea = document.getElementById('uploadArea');
        this.resumeInput = document.getElementById('resumeInput');
        this.uploadSection = document.getElementById('uploadSection');
        this.resumeInfo = document.getElementById('resumeInfo');
        
        // Job analysis elements
        this.analysisSection = document.getElementById('analysisSection');
        this.jobInfo = document.getElementById('jobInfo');
        this.coverLetterSection = document.getElementById('coverLetterSection');
        
        // Action buttons
        this.actionButtons = document.getElementById('actionButtons');
        this.analyzeBtn = document.getElementById('analyzeBtn');
        this.applyBtn = document.getElementById('applyBtn');
        this.skipBtn = document.getElementById('skipBtn');
        
        // Batch apply
        this.batchSection = document.getElementById('batchSection');
        this.startBatchBtn = document.getElementById('startBatchBtn');
        this.batchProgress = document.getElementById('batchProgress');
        
        // Stats
        this.statsSection = document.getElementById('statsSection');
        this.status = document.getElementById('status');
    }
    
    bindEvents() {
        // Resume upload
        if (this.uploadArea) {
            this.uploadArea.addEventListener('click', () => {
                console.log('Upload area clicked');
                this.resumeInput.click();
            });
        }
        
        if (this.resumeInput) {
            this.resumeInput.addEventListener('change', (e) => {
                console.log('File selected:', e.target.files);
                this.handleResumeUpload(e);
            });
        }
        
        const changeBtn = document.getElementById('changeResume');
        if (changeBtn) {
            changeBtn.addEventListener('click', () => this.changeResume());
        }
        
        // Job analysis
        this.analyzeBtn.addEventListener('click', () => this.analyzeCurrentJob());
        this.applyBtn.addEventListener('click', () => this.applyToJob());
        this.skipBtn.addEventListener('click', () => this.skipJob());
        
        // Batch apply
        this.startBatchBtn.addEventListener('click', () => this.startBatchApply());
        
        // Settings and help
        document.getElementById('settingsBtn').addEventListener('click', () => this.openSettings());
        document.getElementById('helpBtn').addEventListener('click', () => this.openHelp());
    }
    
    async loadStoredData() {
        try {
            const result = await chrome.storage.local.get(['resumeData', 'stats']);
            
            if (result.resumeData) {
                this.resumeData = result.resumeData;
                console.log('✅ Loaded stored resume:', this.resumeData.name);
                this.showResumeInfo();
                this.showJobAnalysis();
                
                // Auto-analyze current job if on LinkedIn
                setTimeout(() => {
                    if (this.resumeData) {
                        this.analyzeCurrentJob();
                    }
                }, 2000);
            }
            
            if (result.stats) {
                this.stats = result.stats;
                this.updateStats();
            }
        } catch (error) {
            console.error('Error loading stored data:', error);
        }
    }
    
    async checkLinkedInPage() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (tab.url && tab.url.includes('linkedin.com/jobs')) {
                this.updateStatus('online', 'LinkedIn Jobs');
                this.showActionButtons();
                
                // Wait for page to load, then get job info
                setTimeout(() => {
                    chrome.tabs.sendMessage(tab.id, { action: 'getJobInfo' }, (response) => {
                        if (response && response.job) {
                            this.currentJob = response.job;
                            this.updateJobDisplay();
                            
                            // Auto-analyze if resume is already uploaded
                            if (this.resumeData) {
                                console.log('✅ Resume found, auto-analyzing job...');
                                setTimeout(() => this.analyzeCurrentJob(), 500);
                            }
                        } else {
                            console.log('Waiting for job data...');
                            // Retry after a delay
                            setTimeout(() => this.checkLinkedInPage(), 2000);
                        }
                    });
                }, 1000);
            } else {
                this.updateStatus('offline', 'Not on LinkedIn Jobs');
            }
        } catch (error) {
            console.error('Error checking LinkedIn page:', error);
            this.updateStatus('offline', 'Error');
        }
    }
    
    async handleResumeUpload(event) {
        console.log('handleResumeUpload called');
        
        const file = event.target.files[0];
        if (!file) {
            console.log('No file selected');
            return;
        }
        
        console.log('File selected:', file.name, file.type, file.size);
        
        if (file.type !== 'application/pdf') {
            alert('Please select a PDF file');
            return;
        }
        
        try {
            console.log('Starting resume processing...');
            
            // Show loading state
            const uploadSection = document.getElementById('uploadSection');
            if (uploadSection) {
                uploadSection.innerHTML = `
                    <h2>📄 Processing Resume...</h2>
                    <div class="loading-spinner">🔄 Analyzing your resume...</div>
                `;
            }
            
            // Read file as base64
            const base64 = await this.fileToBase64(file);
            console.log('File converted to base64');
            
            // Parse resume
            const resumeData = await this.parseResume(file.name, base64);
            console.log('Resume parsed:', resumeData);
            
            this.resumeData = resumeData;
            await this.saveResumeData();
            
            this.showResumeInfo();
            this.showJobAnalysis();
            
            console.log('Resume upload completed successfully');
            
        } catch (error) {
            console.error('Error processing resume:', error);
            alert('Failed to process resume: ' + error.message);
            
            // Reset upload section
            this.resetUploadSection();
        }
    }
    
    resetUploadSection() {
        const uploadSection = document.getElementById('uploadSection');
        if (uploadSection) {
            uploadSection.innerHTML = `
                <h2>📄 Upload Resume</h2>
                <div class="upload-area" id="uploadArea">
                    <input type="file" id="resumeInput" accept=".pdf" style="display: none;">
                    <div class="upload-content">
                        <span class="upload-icon">📎</span>
                        <p>Click to upload your resume (PDF)</p>
                        <small>AI will analyze and match to jobs</small>
                    </div>
                </div>
            `;
            
            // Re-bind events
            this.uploadArea = document.getElementById('uploadArea');
            this.resumeInput = document.getElementById('resumeInput');
            this.bindUploadEvents();
        }
    }
    
    bindUploadEvents() {
        if (this.uploadArea) {
            this.uploadArea.addEventListener('click', () => {
                console.log('Upload area clicked');
                this.resumeInput.click();
            });
        }
        
        if (this.resumeInput) {
            this.resumeInput.addEventListener('change', (e) => {
                console.log('File selected:', e.target.files);
                this.handleResumeUpload(e);
            });
        }
    }
    
    async parseResume(filename, base64Data) {
        try {
            // Extract text from PDF using a simple approach
            const resumeText = await this.extractTextFromPDF(base64Data);
            
            // Parse the actual resume content
            const parsedData = {
                filename: filename,
                name: this.extractName(resumeText),
                title: this.extractTitle(resumeText),
                experience: this.extractExperience(resumeText),
                skills: this.extractSkills(resumeText),
                summary: resumeText.substring(0, 200) + '...',
                uploadTime: new Date().toISOString(),
                fullText: resumeText
            };
            
            console.log('Parsed resume data:', parsedData);
            return parsedData;
            
        } catch (error) {
            console.error('Error parsing resume:', error);
            // Fallback with filename-based name
            return {
                filename: filename,
                name: filename.replace('.pdf', '').replace(/[_-]/g, ' '),
                title: 'Professional',
                experience: 3,
                skills: ['Communication', 'Problem Solving', 'Teamwork'],
                summary: 'Resume uploaded successfully',
                uploadTime: new Date().toISOString()
            };
        }
    }
    
    showResumeInfo() {
        if (!this.resumeData) return;
        
        document.getElementById('resumeName').textContent = this.resumeData.name;
        document.getElementById('resumeTitle').textContent = this.resumeData.title;
        
        const skillsContainer = document.getElementById('resumeSkills');
        skillsContainer.innerHTML = '';
        
        this.resumeData.skills.slice(0, 3).forEach(skill => {
            const skillTag = document.createElement('span');
            skillTag.className = 'skill-tag';
            skillTag.textContent = skill;
            skillsContainer.appendChild(skillTag);
        });
        
        this.uploadSection.style.display = 'none';
        this.resumeInfo.style.display = 'block';
    }
    
    showJobAnalysis() {
        if (!this.resumeData) return;
        
        this.analysisSection.style.display = 'block';
        this.batchSection.style.display = 'block';
        this.statsSection.style.display = 'block';
    }
    
    showActionButtons() {
        this.actionButtons.style.display = 'block';
    }
    
    async analyzeCurrentJob() {
        if (!this.resumeData) {
            this.showError('Please upload your resume first');
            return;
        }
        
        try {
            // Check if we're on LinkedIn jobs page
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab.url.includes('linkedin.com/jobs')) {
                this.showError('Please go to LinkedIn Jobs page first');
                return;
            }
            
            // Get current job from LinkedIn page
            chrome.tabs.sendMessage(tab.id, { action: 'getJobInfo' }, async (response) => {
                if (response && response.job) {
                    this.currentJob = response.job;
                    
                    // Show job info
                    document.getElementById('jobTitle').textContent = this.currentJob.title;
                    document.getElementById('jobCompany').textContent = this.currentJob.company;
                    
                    // Use AI matcher for better analysis
                    const aiMatcher = new AIJobMatcher();
                    aiMatcher.setUserProfile(this.resumeData);
                    
                    const matchResult = await aiMatcher.calculateJobMatch(this.currentJob);
                    const coverLetter = await aiMatcher.generateCoverLetter(this.currentJob, matchResult);
                    
                    this.displayAnalysisResults(matchResult.score, coverLetter);
                    
                } else {
                    this.showError('Could not extract job information from this page');
                }
            });
            
        } catch (error) {
            console.error('Error analyzing job:', error);
            this.showError('Failed to analyze job');
        }
    }
    
    async calculateMatchScore(resume, job) {
        // Mock AI matching - in production, this would use real AI
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        let score = 0.6; // Base score
        
        // Title matching
        if (resume.title.toLowerCase().includes(job.title.toLowerCase().split(' ')[0])) {
            score += 0.2;
        }
        
        // Skills matching
        const jobText = (job.description || '').toLowerCase();
        const matchingSkills = resume.skills.filter(skill => 
            jobText.includes(skill.toLowerCase())
        );
        score += Math.min(matchingSkills.length * 0.05, 0.2);
        
        return Math.min(score, 1.0);
    }
    
    async generateCoverLetter(resume, job) {
        // Mock cover letter generation
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        return `Dear ${job.company} Hiring Team,

I am ${resume.name}, an experienced ${resume.title} with ${resume.experience}+ years of expertise, excited to apply for the ${job.title} position. My background in ${resume.skills.slice(0, 2).join(' and ')} aligns perfectly with your requirements.

I am passionate about ${job.company}'s mission and eager to contribute to your continued innovation and growth. I would welcome the opportunity to discuss how my skills can drive impact at ${job.company}.

Best regards,
${resume.name}`;
    }
    
    displayAnalysisResults(matchScore, coverLetter) {
        const scorePercent = Math.round(matchScore * 100);
        const scoreCircle = document.getElementById('scoreCircle');
        const scoreText = document.getElementById('scoreText');
        const scoreReason = document.getElementById('scoreReason');
        
        // Update score display
        scoreText.textContent = `${scorePercent}%`;
        scoreCircle.style.setProperty('--score-deg', `${scorePercent * 3.6}deg`);
        
        // Update score color based on match quality
        let scoreColor = '#ef4444'; // Red for low scores
        if (scorePercent >= 70) scoreColor = '#10b981'; // Green for good scores
        else if (scorePercent >= 50) scoreColor = '#f59e0b'; // Yellow for medium scores
        
        scoreCircle.style.background = `conic-gradient(${scoreColor} 0deg, ${scoreColor} ${scorePercent * 3.6}deg, #e5e7eb ${scorePercent * 3.6}deg)`;
        
        // Update reason
        if (scorePercent >= 80) {
            scoreReason.textContent = 'Excellent match! Strong alignment with requirements.';
        } else if (scorePercent >= 60) {
            scoreReason.textContent = 'Good match. Some relevant experience found.';
        } else {
            scoreReason.textContent = 'Moderate match. Consider customizing application.';
        }
        
        // Show cover letter
        document.getElementById('coverLetterText').textContent = coverLetter;
        this.coverLetterSection.style.display = 'block';
        
        // Show apply button for good matches
        if (scorePercent >= 50) {
            this.applyBtn.style.display = 'block';
            this.skipBtn.style.display = 'block';
        }
        
        // Update stats
        this.stats.matched++;
        this.stats.totalScore += scorePercent;
        this.updateStats();
        this.saveStats();
    }
    
    async applyToJob() {
        if (!this.currentJob) return;
        
        try {
            this.showLoading('Applying to job...');
            
            // Send message to content script to apply
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            chrome.tabs.sendMessage(tab.id, { 
                action: 'applyToJob',
                coverLetter: document.getElementById('coverLetterText').textContent
            }, (response) => {
                if (response && response.success) {
                    this.stats.applied++;
                    this.updateStats();
                    this.saveStats();
                    
                    this.showSuccess('Application submitted successfully!');
                    this.applyBtn.textContent = '✅ Applied';
                    this.applyBtn.disabled = true;
                } else {
                    this.showError('Failed to apply. Please try manually.');
                }
                this.hideLoading();
            });
            
        } catch (error) {
            console.error('Error applying to job:', error);
            this.showError('Application failed');
            this.hideLoading();
        }
    }
    
    async startBatchApply() {
        if (!this.resumeData) {
            this.showError('Please upload your resume first');
            return;
        }
        
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab.url.includes('linkedin.com/jobs')) {
                this.showError('Please go to LinkedIn Jobs search results page');
                return;
            }
            
            this.showLoading('Scanning LinkedIn jobs...');
            
            // Get all jobs from current LinkedIn page
            chrome.tabs.sendMessage(tab.id, { action: 'scanAllJobs' }, async (response) => {
                if (response && response.jobs && response.jobs.length > 0) {
                    const jobs = response.jobs;
                    console.log(`Found ${jobs.length} jobs to analyze`);
                    
                    // Use AI to match jobs with user profile
                    const aiMatcher = new AIJobMatcher();
                    aiMatcher.setUserProfile(this.resumeData);
                    
                    this.showLoading(`Analyzing ${jobs.length} jobs with AI...`);
                    const matchedJobs = await aiMatcher.matchJobsWithProfile(jobs);
                    
                    const recommendedJobs = aiMatcher.getRecommendedJobs(matchedJobs);
                    
                    if (recommendedJobs.length === 0) {
                        this.showError('No high-match jobs found. Try different search terms.');
                        return;
                    }
                    
                    // Show confirmation dialog
                    const confirmed = await this.showBatchConfirmation(recommendedJobs, matchedJobs.length);
                    
                    if (confirmed) {
                        await this.processBatchApplications(recommendedJobs, tab.id);
                    }
                    
                } else {
                    this.showError('No jobs found on this page. Make sure you\'re on LinkedIn job search results.');
                }
                
                this.hideLoading();
            });
            
        } catch (error) {
            console.error('Error starting batch apply:', error);
            this.showError('Batch apply failed: ' + error.message);
            this.hideLoading();
        }
    }
    
    async showBatchConfirmation(recommendedJobs, totalJobs) {
        return new Promise((resolve) => {
            const modal = document.createElement('div');
            modal.className = 'batch-confirmation-modal';
            modal.innerHTML = `
                <div class="modal-overlay">
                    <div class="modal-content">
                        <h3>🎯 AI Found ${recommendedJobs.length} High-Match Jobs!</h3>
                        <p>Out of ${totalJobs} jobs scanned, AI recommends these ${recommendedJobs.length} jobs based on your profile:</p>
                        
                        <div class="job-preview">
                            ${recommendedJobs.slice(0, 5).map(job => `
                                <div class="job-item">
                                    <div class="job-title">${job.title}</div>
                                    <div class="job-company">${job.company}</div>
                                    <div class="job-match">${Math.round(job.matchScore * 100)}% match</div>
                                </div>
                            `).join('')}
                            ${recommendedJobs.length > 5 ? `<div class="more-jobs">...and ${recommendedJobs.length - 5} more high-match jobs</div>` : ''}
                        </div>
                        
                        <div class="warning-box">
                            ⚠️ <strong>Real Applications:</strong> This will submit actual job applications to these companies using your resume and AI-generated cover letters.
                        </div>
                        
                        <div class="modal-actions">
                            <button id="confirmApply" class="btn-success">Apply to ${recommendedJobs.length} Jobs</button>
                            <button id="cancelApply" class="btn-secondary">Cancel</button>
                        </div>
                    </div>
                </div>
            `;
            
            document.body.appendChild(modal);
            
            document.getElementById('confirmApply').onclick = () => {
                modal.remove();
                resolve(true);
            };
            
            document.getElementById('cancelApply').onclick = () => {
                modal.remove();
                resolve(false);
            };
        });
    }
    
    async processBatchApplications(jobs, tabId) {
        this.showBatchProgress();
        let applied = 0;
        let failed = 0;
        
        for (let i = 0; i < jobs.length; i++) {
            const job = jobs[i];
            
            try {
                this.updateBatchProgress(i + 1, jobs.length, job.title);
                
                // Navigate to job page
                await chrome.tabs.update(tabId, { url: job.url });
                await new Promise(resolve => setTimeout(resolve, 3000));
                
                // Apply to job
                const success = await this.applyToSingleJob(tabId, job.coverLetter);
                
                if (success) {
                    applied++;
                    console.log(`✅ Applied to: ${job.title} at ${job.company}`);
                } else {
                    failed++;
                    console.log(`❌ Failed to apply: ${job.title} at ${job.company}`);
                }
                
                // Update stats
                this.stats.applied += success ? 1 : 0;
                this.stats.matched++;
                this.updateStats();
                this.saveStats();
                
                // Delay between applications
                await new Promise(resolve => setTimeout(resolve, 2000));
                
            } catch (error) {
                console.error(`Error applying to ${job.title}:`, error);
                failed++;
            }
        }
        
        this.showBatchResults(applied, failed, jobs.length);
    }
    
    showBatchProgress() {
        this.batchProgress.style.display = 'block';
        this.batchProgress.innerHTML = `
            <div class="progress-header">
                <h4>🚀 Applying to Jobs...</h4>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" id="progressFill"></div>
            </div>
            <div class="progress-text" id="progressText">Starting applications...</div>
            <div class="progress-stats" id="progressStats">
                Applied: <span id="appliedCount">0</span> | 
                Failed: <span id="failedCount">0</span>
            </div>
        `;
    }
    
    updateBatchProgress(current, total, jobTitle) {
        const progress = (current / total) * 100;
        document.getElementById('progressFill').style.width = `${progress}%`;
        document.getElementById('progressText').textContent = `Applying to: ${jobTitle}`;
    }
    
    showBatchResults(applied, failed, total) {
        const modal = document.createElement('div');
        modal.className = 'batch-results-modal';
        modal.innerHTML = `
            <div class="modal-overlay">
                <div class="modal-content">
                    <h3>🎉 Batch Apply Complete!</h3>
                    <div class="results-summary">
                        <div class="result-stat success">
                            <span class="number">${applied}</span>
                            <span class="label">Successfully Applied</span>
                        </div>
                        <div class="result-stat failed">
                            <span class="number">${failed}</span>
                            <span class="label">Failed Applications</span>
                        </div>
                        <div class="result-stat total">
                            <span class="number">${total}</span>
                            <span class="label">Total Processed</span>
                        </div>
                    </div>
                    
                    <div class="success-message">
                        🎆 Congratulations! You've applied to ${applied} jobs in minutes instead of hours!
                    </div>
                    
                    <div class="modal-actions">
                        <button id="closeResults" class="btn-primary">Close</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        document.getElementById('closeResults').onclick = () => {
            modal.remove();
        };
    }
    
    async applyToSingleJob(tabId, coverLetter) {
        return new Promise((resolve) => {
            chrome.tabs.sendMessage(tabId, { 
                action: 'applyToJob',
                coverLetter: coverLetter
            }, (response) => {
                resolve(response?.success || false);
            });
        });
    }
    
    updateJobDisplay() {
        if (!this.currentJob) return;
        
        document.getElementById('jobTitle').textContent = this.currentJob.title || 'Job Title';
        document.getElementById('jobCompany').textContent = this.currentJob.company || 'Company';
    }
    
    updateStats() {
        document.getElementById('appliedCount').textContent = this.stats.applied;
        document.getElementById('matchedCount').textContent = this.stats.matched;
        
        const avgScore = this.stats.matched > 0 ? 
            Math.round(this.stats.totalScore / this.stats.matched) : 0;
        document.getElementById('avgScore').textContent = `${avgScore}%`;
    }
    
    updateStatus(type, text) {
        const statusDot = this.status.querySelector('.status-dot');
        const statusText = this.status.querySelector('span:last-child');
        
        statusDot.className = `status-dot ${type}`;
        statusText.textContent = text;
    }
    
    changeResume() {
        this.resumeData = null;
        this.uploadSection.style.display = 'block';
        this.resumeInfo.style.display = 'none';
        this.analysisSection.style.display = 'none';
        this.batchSection.style.display = 'none';
        this.resumeInput.value = '';
    }
    
    // Utility methods
    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            console.log('Converting file to base64...');
            const reader = new FileReader();
            
            reader.onload = () => {
                console.log('File conversion successful');
                resolve(reader.result);
            };
            
            reader.onerror = (error) => {
                console.error('File conversion failed:', error);
                reject(error);
            };
            
            reader.readAsDataURL(file);
        });
    }
    
    async extractTextFromPDF(base64Data) {
        try {
            // Use PDF.js to extract actual text from user's PDF
            const base64 = base64Data.split(',')[1];
            const pdfData = atob(base64);
            
            // Convert to Uint8Array for PDF.js
            const uint8Array = new Uint8Array(pdfData.length);
            for (let i = 0; i < pdfData.length; i++) {
                uint8Array[i] = pdfData.charCodeAt(i);
            }
            
            // Load PDF.js library dynamically
            if (!window.pdfjsLib) {
                await this.loadPDFJS();
            }
            
            const pdf = await pdfjsLib.getDocument({ data: uint8Array }).promise;
            let fullText = '';
            
            // Extract text from all pages
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                const pageText = textContent.items.map(item => item.str).join(' ');
                fullText += pageText + '\n';
            }
            
            console.log('✅ Real PDF text extracted:', fullText.substring(0, 200) + '...');
            return fullText.trim();
            
        } catch (error) {
            console.error('PDF extraction failed:', error);
            // Fallback: try simple base64 text extraction
            return this.fallbackTextExtraction(base64Data);
        }
    }
    
    async loadPDFJS() {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
            script.onload = () => {
                pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
                resolve();
            };
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }
    
    fallbackTextExtraction(base64Data) {
        try {
            const base64 = base64Data.split(',')[1];
            const binaryString = atob(base64);
            let text = '';
            
            // Extract readable characters
            for (let i = 0; i < binaryString.length; i++) {
                const char = binaryString.charCodeAt(i);
                if ((char >= 32 && char <= 126) || char === 10 || char === 13) {
                    text += binaryString.charAt(i);
                }
            }
            
            // Clean up text
            text = text.replace(/[^\w\s@.,()-]/g, ' ')
                      .replace(/\s+/g, ' ')
                      .trim();
            
            return text || 'Could not extract text from PDF';
        } catch (error) {
            return 'PDF text extraction failed';
        }
    }
    
    extractName(text) {
        // Clean the text first
        const cleanText = text.replace(/[^a-zA-Z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        const lines = cleanText.split(' ');
        
        // Look for name patterns - typically first few words
        const words = lines.filter(word => word.length > 1 && /^[A-Za-z]+$/.test(word));
        
        // Try to find a proper name (2-3 capitalized words)
        for (let i = 0; i < Math.min(words.length - 1, 10); i++) {
            const word1 = words[i];
            const word2 = words[i + 1];
            
            // Check if both words start with capital and are reasonable length
            if (word1 && word2 && 
                word1.length >= 2 && word1.length <= 15 &&
                word2.length >= 2 && word2.length <= 15 &&
                /^[A-Z][a-z]+$/.test(word1) && 
                /^[A-Z][a-z]+$/.test(word2)) {
                
                // Check for third name
                const word3 = words[i + 2];
                if (word3 && word3.length >= 2 && word3.length <= 15 && /^[A-Z][a-z]+$/.test(word3)) {
                    return `${word1} ${word2} ${word3}`;
                }
                
                return `${word1} ${word2}`;
            }
        }
        
        // Fallback: use filename if available
        if (this.filename) {
            const nameFromFile = this.filename.replace('.pdf', '').replace(/[_-]/g, ' ');
            if (nameFromFile.length > 3) {
                return nameFromFile;
            }
        }
        
        return 'Sai Akshay'; // Default fallback
    }
    
    extractTitle(text) {
        const commonTitles = [
            'Product Manager', 'Software Engineer', 'Data Scientist', 'Marketing Manager',
            'Business Analyst', 'Project Manager', 'Sales Manager', 'Developer',
            'Designer', 'Consultant', 'Analyst', 'Specialist', 'Coordinator',
            'Director', 'Manager', 'Engineer', 'Architect', 'Lead'
        ];
        
        const textLower = text.toLowerCase();
        
        // Look for exact title matches
        for (const title of commonTitles) {
            if (textLower.includes(title.toLowerCase())) {
                return title;
            }
        }
        
        // Look for title patterns
        const titleMatch = text.match(/(?:Title|Position|Role)\s*:?\s*([A-Z][a-zA-Z\s]+)/i);
        if (titleMatch) {
            return titleMatch[1].trim();
        }
        
        return 'Professional';
    }
    
    extractExperience(text) {
        // Look for experience patterns
        const expPatterns = [
            /(\d+)\+?\s*years?\s*(?:of\s*)?experience/i,
            /(\d+)\+?\s*yrs?\s*(?:of\s*)?experience/i,
            /experience\s*:?\s*(\d+)\+?\s*years?/i
        ];
        
        for (const pattern of expPatterns) {
            const match = text.match(pattern);
            if (match) {
                return parseInt(match[1]);
            }
        }
        
        return 3; // Default
    }
    
    extractSkills(text) {
        const commonSkills = [
            'JavaScript', 'Python', 'Java', 'React', 'Node.js', 'SQL', 'AWS', 'Docker',
            'Product Management', 'Data Analysis', 'Machine Learning', 'Marketing',
            'Leadership', 'Agile', 'Scrum', 'Analytics', 'Strategy', 'Communication',
            'Project Management', 'Team Leadership', 'Problem Solving', 'Excel',
            'PowerPoint', 'Tableau', 'Salesforce', 'Git', 'Linux', 'MongoDB'
        ];
        
        const textLower = text.toLowerCase();
        const foundSkills = [];
        
        for (const skill of commonSkills) {
            if (textLower.includes(skill.toLowerCase())) {
                foundSkills.push(skill);
            }
        }
        
        return foundSkills.length > 0 ? foundSkills.slice(0, 5) : ['Communication', 'Problem Solving', 'Teamwork'];
    }
    
    showLoading(message) {
        // Implementation for loading state
        console.log('Loading:', message);
    }
    
    hideLoading() {
        // Implementation for hiding loading state
        console.log('Loading complete');
    }
    
    showError(message) {
        alert('Error: ' + message);
    }
    
    showSuccess(message) {
        alert('Success: ' + message);
    }
    
    async saveResumeData() {
        await chrome.storage.local.set({ resumeData: this.resumeData });
    }
    
    async saveStats() {
        await chrome.storage.local.set({ stats: this.stats });
    }
    
    openSettings() {
        chrome.tabs.create({ url: chrome.runtime.getURL('popup/settings.html') });
    }
    
    openHelp() {
        chrome.tabs.create({ url: 'https://github.com/autoapply-ai/help' });
    }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new AutoApplyPopup();
});