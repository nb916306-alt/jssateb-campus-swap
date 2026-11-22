# CampusSwap for every college

## What will change
- Remove JSSATEB-specific branding and copy so CampusSwap reads as a marketplace for college students everywhere.
- Let students enter their college name at registration; associate listings with that college and show campus labels so buyers can filter listings by college.
- Make new accounts usable as soon as the existing sign-in/email-confirmation flow allows. Remove administrator approval as a signup step while retaining account suspension/rejection for safety.
- Update the affected page titles and descriptions, and test the access rule that pending registrations no longer wait for approval.

## Assumptions
- Students can type any college name rather than being limited to a preloaded directory.
- Existing email confirmation settings remain unchanged; only administrator approval is removed.

## Technical details
- Use the existing college records and signup profile trigger to create/find a college from the submitted name, without exposing college creation to anonymous users.
- Update database access checks and the seller directory so pending accounts are usable while rejected or suspended accounts remain blocked.
- Update signup/profile forms, listing labels and the Explore college filter; preserve existing marketplace and report moderation behavior.
