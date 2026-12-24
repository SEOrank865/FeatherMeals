// DOM Elements
const emailPopup = document.getElementById('emailPopup');
const emailForm = document.getElementById('emailForm');
const navToggle = document.querySelector('.nav-toggle');
const navMenu = document.querySelector('.nav-menu');
const navbar = document.querySelector('.navbar');

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    // Show popup after 5 seconds - DISABLED
    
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
    
    // Escape key to close popup
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && emailPopup && emailPopup.classList.contains('active')) {
            closePopup();
        }
    });
}

function closePopup() {
    emailPopup.classList.remove('active');
}

function openMealPlanner() {
    location.href = 'meal-planning.html';
}

function handleEmailSubmit(e) {
    e.preventDefault();
    closePopup();
    document.getElementById('updates-email')?.focus();
}

// Show notification (for errors and other messages)
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            ${type === 'error'
                ? '<svg class="icon icon-exclamation-circle" viewBox="0 0 24 24" width="1em" height="1em" focusable="false" aria-hidden="true"><circle cx="12" cy="12" r="8.25"/><path d="M12 8v5"/><path d="M12 16h.01"/></svg>'
                : '<svg class="icon icon-info-circle" viewBox="0 0 24 24" width="1em" height="1em" focusable="false" aria-hidden="true"><circle cx="12" cy="12" r="8.25"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>'}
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
