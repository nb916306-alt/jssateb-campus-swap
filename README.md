# Jssateb Campus Swap

Build a JSSATEB Student Marketplace App



Act as a senior full-stack developer, UI/UX designer and product architect.



Build a complete, responsive, mobile-first student marketplace web application called CampusSwap.



1. Project overview



CampusSwap is an exclusive student-to-student second-hand marketplace for JSS Academy of Technical Education, Bengaluru (JSSATEB).



The platform connects seniors who want to sell their used academic materials with juniors and other students who need affordable study materials.



The first release must serve JSSATEB students only. The application should be architected so that other colleges can be added in the future.



2. Target users



- Seniors selling used materials.

- Juniors purchasing affordable materials.

- Students exchanging useful academic items.

- College administrator managing the marketplace.



3. Main features



A. User authentication



- Student registration and login.

- Student name, email, branch, semester and college details.

- Restrict access to approved JSSATEB students.

- Use institutional email verification if an appropriate college email domain is available.

- Otherwise provide administrator-approved registration.

- Password reset and logout.

- Secure authentication.



Do not assume an email domain without verifying it.



B. Homepage



Create a modern marketplace homepage containing:



- CampusSwap logo and branding.

- Search bar.

- Category navigation.

- Recently added products.

- Popular listings.

- Affordable student deals.

- Clear Sell an Item button.

- Navigation for Home, Explore, Sell and Profile.



C. Product categories



Create these categories:



1. Engineering Textbooks

2. Handwritten Notes

3. Previous Year Question Papers

4. Lab Records and Manuals

5. Scientific Calculators

6. Stationery

7. Engineering Tools

8. Other College Essentials



D. Sell an item



Students should be able to:



- Upload up to 5 product photographs.

- Enter product title.

- Select category.

- Select branch and semester.

- Enter subject name.

- Add description.

- Select condition: Like New, Good or Used.

- Set selling price in INR.

- Add optional original price.

- Publish the listing.



Allow sellers to edit, delete and mark their products as sold.



E. Explore and search



Create a marketplace browsing experience with:



- Product search.

- Category filters.

- Branch filters.

- Semester filters.

- Subject filters.

- Price range filters.

- Condition filters.

- Newest listings first.

- Relevant search results.



F. Product details



Each product page should display:



- Product photographs.

- Product title.

- Selling price.

- Original price, if provided.

- Condition.

- Description.

- Category.

- Branch and semester.

- Seller profile.

- Date posted.

- Contact Seller button.

- Save to Wishlist button.



G. Buyer and seller communication



For the first version:



- Allow buyers to contact sellers through a safe contact option.

- Do not expose personal contact details publicly.

- Allow sellers to manage inquiries.

- Let buyers arrange payment and collection directly.

- Clearly state that CampusSwap does not process payments.



H. User dashboard



Create a personal dashboard with:



- My Listings.

- My Wishlist.

- My Sales.

- My Purchases or Inquiries.

- Edit Profile.

- Account Settings.



I. Admin dashboard



Provide administrator functionality:



- View registered users.

- Approve or reject registrations.

- View all listings.

- Remove inappropriate listings.

- Manage reported products and users.

- Suspend accounts when necessary.

- View marketplace statistics.

- Track total users, active listings and sold items.



4. UI/UX design



Design a premium, minimal and professional student marketplace.



Design direction:



- Modern and clean interface.

- White or light background.

- Deep navy and blue primary colors.

- Subtle shadows.

- Rounded cards.

- Clean typography.

- High-quality product image layouts.

- Simple navigation.

- Mobile-first responsive design.



Avoid clutter, unnecessary animations and complicated interfaces.



The application should feel like a modern e-commerce marketplace designed specifically for college students.



5. Technical requirements



Use:



- React for frontend.

- Tailwind CSS for styling.

- Supabase for backend services.

- Supabase Authentication for user accounts.

- Supabase PostgreSQL for database.

- Supabase Storage for product photographs.



Create appropriate database tables for:



- Users.

- Products.

- Categories.

- Wishlist.

- Inquiries.

- Reports.



Implement proper database relationships and access policies.



Security requirements:



- Enable Row Level Security (RLS).

- Users can edit only their own listings.

- Users cannot access another user's private information.

- Only administrators can access admin controls.

- Validate uploaded images and form inputs.

- Never expose secret API keys in frontend code.



6. Important business rules



- Initially, only JSSATEB students are supported.

- All prices must be displayed in Indian Rupees (₹).

- No online payment gateway in version 1.

- Sellers and buyers arrange payment and collection themselves.

- Sellers must mark unavailable products as sold.

- Do not allow duplicate or misleading listings.

- Include a report listing option.



7. Future scalability



Keep the architecture ready for future features:



- Multiple colleges.

- College-specific marketplaces.

- In-app messaging.

- Online payment integration.

- Product recommendations.

- Student verification badges.

- Mobile application.



Do not implement expensive or unnecessary features in the MVP.



8. Development instructions



Build the application in phases.



Phase 1: Design the complete UI and navigation.



Phase 2: Implement authentication and student profiles.



Phase 3: Implement product listings and database integration.



Phase 4: Implement search, filters and product details.



Phase 5: Implement wishlist, inquiries and admin dashboard.



Phase 6: Test the entire application on mobile and desktop.



Do not create a frontend-only demo with fake functionality. Connect all essential features to the backend.



Before finishing:



- Test registration and login.

- Test creating and editing listings.

- Test image uploads.

- Test search and filters.

- Test wishlist functionality.

- Test admin permissions.

- Test security policies.



Final objective



Deliver a functional, attractive and secure JSSATEB-only student marketplace MVP called CampusSwap.



Prioritize simplicity, usability, affordability and reliability.



Build this as a real application that can be tested by actual college students, not just a visual prototype.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ffd8b358-2678-4610-9b51-010d49499d95).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
