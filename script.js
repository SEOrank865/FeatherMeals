// DOM Elements
const emailPopup = document.getElementById('emailPopup');
const emailForm = document.getElementById('emailForm');
const successMessage = document.getElementById('successMessage');
const navToggle = document.querySelector('.nav-toggle');
const navMenu = document.querySelector('.nav-menu');
const navbar = document.querySelector('.navbar');

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    // Show popup after 5 seconds - DISABLED
    // setTimeout(showPopup, 5000);
    
    // Setup event listeners
    setupEventListeners();
    
    // Setup smooth scrolling
    setupSmoothScrolling();
    
    // Setup navbar scroll effect
    setupNavbarScroll();
});

// Setup all event listeners
function setupEventListeners() {
    // Navigation toggle
    if (navToggle) {
        navToggle.addEventListener('click', toggleMobileMenu);
    }
    
    // Close mobile menu when clicking on a link
    document.querySelectorAll('.nav-menu a').forEach(link => {
        link.addEventListener('click', () => {
            if (!navMenu || !navToggle) return;
            navMenu.classList.remove('active');
            navToggle.classList.remove('active');
            navToggle.setAttribute('aria-expanded', 'false');
        });
    });
    
    // Email form submission
    if (emailForm) {
        emailForm.addEventListener('submit', handleEmailSubmit);
    }
    
    // Close popup when clicking outside
    if (emailPopup) {
        emailPopup.addEventListener('click', function(e) {
            if (e.target === emailPopup) {
                closePopup();
            }
        });
    }
    
    // Newsletter form in footer
    const newsletterForm = document.querySelector('.newsletter-form');
    if (newsletterForm) {
        newsletterForm.addEventListener('submit', handleNewsletterSubmit);
    }
    
    // Escape key to close popup
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && emailPopup && emailPopup.classList.contains('active')) {
            closePopup();
        }
    });
}

// Show email popup
function showPopup() {
    emailPopup.classList.add('active');
    document.body.style.overflow = 'hidden';
}

// Close email popup
function closePopup() {
    emailPopup.classList.remove('active');
    document.body.style.overflow = 'auto';
}

// Open meal planner (button click)
function openMealPlanner() {
    showPopup();
}

// Handle email form submission
function handleEmailSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(emailForm);
    const email = formData.get('email');
    
    // Validate form
    if (!email) {
        showNotification('Please enter your email address', 'error');
        return;
    }
    
    // Validate email format
    if (!isValidEmail(email)) {
        showNotification('Please enter a valid email address', 'error');
        return;
    }
    
    // Simulate API call (in real implementation, this would be an actual API call)
    simulateEmailCapture(email);
}

// Handle newsletter form submission
function handleNewsletterSubmit(e) {
    e.preventDefault();
    
    const email = e.target.querySelector('input[type="email"]').value;
    
    if (!email || !isValidEmail(email)) {
        showNotification('Please enter a valid email address', 'error');
        return;
    }
    
    // Simulate newsletter subscription
    simulateNewsletterSubscription(email);
}

// Validate email format
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Send email to Google Sheet
function simulateEmailCapture(email) {
    // Show loading state
    const submitBtn = emailForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Sending...';
    submitBtn.disabled = true;
    
    // Send data to Google Sheet
    const data = {
        email: email,
        date: new Date().toISOString(),
        source: 'popup'
    };
    
    fetch('https://script.google.com/macros/s/AKfycbzTwkDEjoqkW6saX3hEQhJZ_29aBO70mNOs2-pGVHwV2G72Eh9Q00MR-7PAEWXwMPZ5/exec', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
        mode: 'no-cors'
    })
    .then(() => {
        // Show success message
        showSuccessMessage();
        
        // Reset form
        emailForm.reset();
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
        
        // Close popup
        setTimeout(() => {
            closePopup();
        }, 2000);
        
        console.log('Email sent to Google Sheet:', { email });
    })
    .catch((error) => {
        console.error('Error sending to Google Sheet:', error);
        
        // Still show success to user even if there's an error
        showSuccessMessage();
        
        // Reset form
        emailForm.reset();
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
        
        // Close popup
        setTimeout(() => {
            closePopup();
        }, 2000);
    });
}

// Send newsletter subscription to Google Sheet
function simulateNewsletterSubscription(email) {
    const data = {
        email: email,
        date: new Date().toISOString(),
        source: 'newsletter'
    };
    
    fetch('https://script.google.com/macros/s/AKfycbzTwkDEjoqkW6saX3hEQhJZ_29aBO70mNOs2-pGVHwV2G72Eh9Q00MR-7PAEWXwMPZ5/exec', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
        mode: 'no-cors'
    })
    .then(() => {
        showNotification('Successfully subscribed to newsletter!', 'success');
        
        // Reset form
        document.querySelector('.newsletter-form').reset();
        
        console.log('Newsletter subscription sent to Google Sheet:', email);
    })
    .catch((error) => {
        console.error('Error sending newsletter to Google Sheet:', error);
        
        // Still show success to user even if there's an error
        showNotification('Successfully subscribed to newsletter!', 'success');
        
        // Reset form
        document.querySelector('.newsletter-form').reset();
    });
}

// Show success message
function showSuccessMessage() {
    successMessage.classList.add('show');
    
    setTimeout(() => {
        successMessage.classList.remove('show');
    }, 5000);
}

// Show notification (for errors and other messages)
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas ${type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
            <span>${message}</span>
        </div>
    `;
    
    // Add styles if not already present
    if (!document.querySelector('#notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                background: ${type === 'error' ? '#dc3545' : '#007bff'};
                color: white;
                padding: 1rem 1.5rem;
                border-radius: 8px;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
                z-index: 3000;
                animation: slideInRight 0.3s ease;
                max-width: 300px;
            }
            .notification-content {
                display: flex;
                align-items: center;
                gap: 0.5rem;
            }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(notification);
    
    // Auto remove after 3 seconds
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// Toggle mobile menu
function toggleMobileMenu() {
    if (!navMenu || !navToggle) return;
    const open = navMenu.classList.toggle('active');
    navToggle.classList.toggle('active', open);
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
}

// Setup smooth scrolling for anchor links
function setupSmoothScrolling() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                const offsetTop = target.offsetTop - 70; // Account for fixed navbar
                window.scrollTo({
                    top: offsetTop,
                    behavior: 'smooth'
                });
            }
        });
    });
}

// Scroll to specific section
function scrollToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        const offsetTop = section.offsetTop - 70;
        window.scrollTo({
            top: offsetTop,
            behavior: 'smooth'
        });
    }
}

// Setup navbar scroll effect
function setupNavbarScroll() {
    window.addEventListener('scroll', function() {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });
}

// Utility function to check if element is in viewport
function isInViewport(element) {
    const rect = element.getBoundingClientRect();
    return (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
}

// Add scroll animations for elements
function setupScrollAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver(function(entries) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('animate-in');
            }
        });
    }, observerOptions);
    
    // Observe elements for animation
    document.querySelectorAll('.recipe-card, .blog-card, .featured-card, .planning-card').forEach(el => {
        observer.observe(el);
    });
}

// Initialize scroll animations when DOM is ready
document.addEventListener('DOMContentLoaded', setupScrollAnimations);

// Add CSS for scroll animations
const animationStyles = document.createElement('style');
animationStyles.textContent = `
    .recipe-card,
    .blog-card,
    .featured-card,
    .planning-card {
        opacity: 0;
        transform: translateY(30px);
        transition: opacity 0.6s ease, transform 0.6s ease;
    }
    
    .animate-in {
        opacity: 1;
        transform: translateY(0);
    }
    
    @media (prefers-reduced-motion: reduce) {
        .recipe-card,
        .blog-card,
        .featured-card,
        .planning-card {
            opacity: 1;
            transform: none;
        }
    }
`;
document.head.appendChild(animationStyles);

// Recipe card interactions
document.querySelectorAll('.recipe-card, .blog-card').forEach(card => {
    card.addEventListener('click', function() {
        // In a real implementation, this would navigate to the recipe/blog post
        console.log('Card clicked:', this.querySelector('h3').textContent);
    });
});

// Planning tool interactions
document.querySelectorAll('.planning-card button').forEach(button => {
    button.addEventListener('click', function() {
        const card = this.closest('.planning-card');
        const toolName = card.querySelector('h3').textContent;
        console.log('Planning tool clicked:', toolName);
        
        // In a real implementation, this would open the specific planning tool
        showNotification(`${toolName} coming soon!`, 'info');
    });
});

// Search functionality (for future implementation)
function setupSearch() {
    const searchInput = document.querySelector('#search-input');
    if (searchInput) {
        searchInput.addEventListener('input', function(e) {
            const query = e.target.value.toLowerCase();
            // Implement search logic here
            console.log('Search query:', query);
        });
    }
}

// Filter functionality (for recipes/blog)
function setupFilters() {
    const filterButtons = document.querySelectorAll('.filter-btn');
    if (filterButtons.length > 0) {
        filterButtons.forEach(button => {
            button.addEventListener('click', function() {
                const filter = this.dataset.filter;
                // Implement filter logic here
                console.log('Filter selected:', filter);
                
                // Update active state
                filterButtons.forEach(btn => btn.classList.remove('active'));
                this.classList.add('active');
            });
        });
    }
}

// Initialize filters when DOM is ready
document.addEventListener('DOMContentLoaded', setupFilters);

// Print functionality for recipes/meal plans
function printContent(contentId) {
    const content = document.getElementById(contentId);
    if (content) {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
                <head>
                    <title>Print - FeatherMeals</title>
                    <style>
                        body { font-family: 'Inter', sans-serif; line-height: 1.6; }
                        h1, h2, h3 { font-family: 'Playfair Display', serif; }
                        .no-print { display: none; }
                    </style>
                </head>
                <body>
                    ${content.innerHTML}
                </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    }
}

// Share functionality
function shareContent(title, url) {
    if (navigator.share) {
        navigator.share({
            title: title,
            url: url
        }).then(() => {
            console.log('Content shared successfully');
        }).catch((error) => {
            console.log('Error sharing:', error);
        });
    } else {
        // Fallback for browsers that don't support Web Share API
        navigator.clipboard.writeText(url).then(() => {
            showNotification('Link copied to clipboard!', 'success');
        });
    }
}

// Analytics tracking (placeholder)
function trackEvent(eventName, properties = {}) {
    // In a real implementation, this would send data to analytics service
    console.log('Event tracked:', eventName, properties);
}

// Track popup views
if (emailPopup) {
    emailPopup.addEventListener('click', function() {
        if (this.classList.contains('active')) {
            trackEvent('popup_viewed');
        }
    });
}

// Track form submissions
if (emailForm) {
    emailForm.addEventListener('submit', function() {
        trackEvent('email_form_submitted');
    });
}

// Performance monitoring
window.addEventListener('load', function() {
    const loadTime = performance.now();
    console.log('Page load time:', loadTime, 'ms');
    
    // Track slow loading
    if (loadTime > 3000) {
        console.warn('Slow page load detected');
    }
});
