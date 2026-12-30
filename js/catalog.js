/* =============================================
   TEHCS — Service catalogue
   One source of truth for the services page, the contact form's
   service dropdown and the "Book" links. Mirrors the TEHCS mobile app
   (lib/screens/services_screen.dart) — keep the two in sync.

   Each service: [name, emoji, duration, description]
============================================= */
window.TEHCS_CATALOG = [
  {
    key: 'cleaning', label: 'Cleaning', cls: 'cat-cl',
    sub: 'House · Office · Deep Clean · End of Tenancy',
    intro: {
      img: 'images/House.jpg', alt: 'Professional cleaner at work in a home',
      title: 'Spotless spaces,<br>home or business.',
      text: 'From a weekly domestic clean to end-of-tenancy, after-builders and hotel cleaning — our vetted cleaning teams work to a checklist so nothing gets missed.'
    },
    groups: [
      { name: 'Home Cleaning', emoji: '🏠', color: '#2980B9',
        desc: 'Everyday and one-off cleaning for homes and flats.',
        services: [
          ['Domestic Cleaning', '🧹', '2–4 hrs', 'Regular cleaning of houses, flats and apartments.'],
          ['Deep Cleaning', '✨', '4–8 hrs', 'Intensive cleaning of kitchens, bathrooms, bedrooms and living areas.'],
          ['End-of-Tenancy Cleaning', '🔑', '4–10 hrs', 'Detailed cleaning before a property is handed back to a landlord or letting agent.'],
          ['Move-In / Move-Out Cleaning', '📦', '3–6 hrs', 'Preparing a property for a new occupant or after someone moves out.']
        ] },
      { name: 'Commercial & Hospitality', emoji: '🏢', color: '#16A085',
        desc: 'Offices, shops, hotels and shared spaces.',
        services: [
          ['Office Cleaning', '🏢', 'Flexible', 'Cleaning offices, meeting rooms, kitchens, toilets and shared areas.'],
          ['Commercial Cleaning', '🏪', 'Flexible', 'Cleaning shops, businesses and commercial premises.'],
          ['Hotel & Hospitality Cleaning', '🛎️', 'Flexible', 'Guest rooms, corridors, reception areas and other hotel spaces.'],
          ['Communal Area Cleaning', '🏗️', 'Flexible', 'Staircases, hallways, lifts, shared kitchens and other communal spaces.']
        ] },
      { name: 'Specialist & Contract', emoji: '✨', color: '#5B4FCF',
        desc: 'Post-build, event and scheduled contract cleaning.',
        services: [
          ['After-Builders Cleaning', '🔨', '4–8 hrs', 'Removing dust, dirt and construction residue after building or renovation work.'],
          ['Event Cleaning', '🎉', 'Flexible', 'Cleaning before, during or after events.'],
          ['Regular Contract Cleaning', '📋', 'Contract', 'Scheduled cleaning services for homes, offices, businesses and other premises.']
        ] }
    ]
  },
  {
    key: 'laundry', label: 'Laundry', cls: 'cat-l',
    sub: 'Washing · Ironing · Bedding · Collected and delivered',
    intro: {
      img: 'images/laundry-service.jpg', alt: 'TEHCS laundry service with pick up and delivery',
      title: 'We collect. We clean.<br>We deliver.',
      text: 'Twitch Empire Laundry takes the stress out of washing, drying and ironing. We collect your clothes from your door, clean them professionally and bring them back to you.'
    },
    groups: [
      { name: 'Everyday Clothes', emoji: '👕', color: '#C2570C',
        desc: 'Collected, washed, dried, ironed and brought back to you.',
        services: [
          ['Wash & Dry', '🧺', 'Flexible', 'Professional washing and drying of everyday clothes.'],
          ['Wash, Dry & Iron', '👕', 'Flexible', 'Complete laundry care, ready to wear.'],
          ['Ironing Services', '👔', 'Flexible', 'Professional ironing and garment finishing.']
        ] },
      { name: 'Bedding & Household', emoji: '🛏️', color: '#00838F',
        desc: 'Duvets, sheets, blankets, curtains and household fabrics.',
        services: [
          ['Bedding & Duvet Cleaning', '🛏️', 'Flexible', 'Cleaning bedsheets, blankets, duvets and pillowcases.'],
          ['Curtains & Household Laundry', '🪟', 'Flexible', 'Cleaning selected household fabrics.']
        ] },
      { name: 'Express & Business', emoji: '⚡', color: '#5B4FCF',
        desc: 'Priority laundry, and regular laundry for businesses.',
        services: [
          ['Express Laundry', '⚡', 'Priority', 'Priority laundry processing at an additional charge.'],
          ['Business Laundry', '🏨', 'Flexible', 'Laundry solutions for hotels, salons, guesthouses, offices and other businesses.']
        ] }
    ]
  },
  {
    key: 'delivery', label: 'Delivery', cls: 'cat-d',
    sub: 'Motorbike delivery · Car and taxi · Van hire and moving',
    intro: {
      img: 'images/delivery-service.jpg', alt: 'TEHCS motorbike rider with a delivery box',
      title: 'We pick up. We deliver.<br>We move you.',
      text: 'Groceries, food, a parcel, a taxi or a van for your move: tell us the pickup and the destination. We agree the price with you before we set off.'
    },
    groups: [
      { name: 'Motorbike Pickup & Delivery', emoji: '🏍️', color: '#0369A1',
        desc: 'Shopping, food, parcels and documents, collected and delivered.',
        services: [
          ['Grocery & Supermarket Pickup', '🛒', 'Flexible', 'We collect your grocery and supermarket shopping.'],
          ['Food & Restaurant Pickup', '🍔', 'Flexible', 'We collect your food and restaurant orders.'],
          ['Parcel Pickup & Delivery', '📦', 'Flexible', 'Parcels picked up and delivered to their destination.'],
          ['Document Delivery', '📄', 'Flexible', 'Documents collected and delivered with care.'],
          ['Pharmacy & Shop Collection', '💊', 'Flexible', 'Pharmacy and approved shopping collections.'],
          ['Small Business Delivery', '🏪', 'Flexible', 'Deliveries to your customers for small businesses.'],
          ['Personal Shopping & Errands', '🛍️', 'Flexible', 'A rider shops or runs an errand for you.']
        ] },
      { name: 'Car & Taxi', emoji: '🚕', color: '#1B2B5E',
        desc: 'Comfortable rides, airport transfers and business journeys.',
        services: [
          ['Personal Transport', '🚗', 'Flexible', 'A comfortable car for your everyday journeys.'],
          ['Home & Office Pickup', '🏠', 'Flexible', 'Picked up from your home or office.'],
          ['Airport Transfer', '✈️', 'Flexible', 'To or from the airport, planned around your flight.'],
          ['Business Transport', '💼', 'Flexible', 'Journeys for work, meetings and clients.'],
          ['Scheduled Journey', '📅', 'Flexible', 'Book ahead for the date and time you need.'],
          ['Point-to-Point Journey', '📍', 'Flexible', 'A direct journey from one address to another.']
        ] },
      { name: 'Van Hire & Moving', emoji: '🚚', color: '#0F766E',
        desc: 'House and office moves, furniture and large items.',
        services: [
          ['House Moving', '🏡', 'Flexible', 'A van and driver to move your household belongings.'],
          ['Apartment Relocation', '🏢', 'Flexible', 'Moving to or from a flat or apartment.'],
          ['Office Relocation', '🗄️', 'Flexible', 'Moving desks, equipment and files to your new office.'],
          ['Furniture Transport', '🛋️', 'Flexible', 'Sofas, beds, tables and other furniture.'],
          ['Appliance Collection & Delivery', '🧊', 'Flexible', 'Fridges, cookers, washing machines and other appliances.'],
          ['Large-Item Transport', '📐', 'Flexible', 'Items too big for a car or motorbike.'],
          ['Business Goods Transport', '🚚', 'Flexible', 'Goods and stock moved for small businesses.']
        ] }
    ]
  },
  {
    key: 'beauty', label: 'Beauty Care', cls: 'cat-b',
    sub: 'Hair · Barbering · Makeup · Nails · Facials at home',
    intro: {
      img: 'images/beauty.jpg', alt: 'TEHCS barber, makeup artist and hairdresser with clients at home',
      title: 'Beauty care,<br>at your doorstep.',
      text: 'No need to travel to a salon or barbershop. Book a qualified beauty professional and they come to your home with what they need. We agree the price with you first.'
    },
    groups: [
      { name: 'Hairdressing', emoji: '💇🏾‍♀️', color: '#9B2193',
        desc: 'Braids, weaves, wigs and natural hair, styled at home.',
        services: [
          ['Braiding', '💇🏾‍♀️', '2–6 hrs', 'Braids and cornrows in the style and length you choose.'],
          ['Weaving', '🎀', '2–4 hrs', 'Weaves and extensions, sewn in and styled at home.'],
          ['Wig Styling & Fitting', '👩🏾', '1–3 hrs', 'Wigs fitted, cut and styled to suit you.'],
          ['Natural Hair Styling', '🌿', '1–3 hrs', 'Washing, treating and styling natural hair.']
        ] },
      { name: 'Barbering', emoji: '💈', color: '#1B2B5E',
        desc: 'Haircuts, beard trimming and shaving.',
        services: [
          ['Haircut', '💈', '30–60 mins', 'A fresh cut at home, from simple trims to fades.'],
          ['Beard Trimming', '🧔🏾', '20–40 mins', 'Your beard trimmed, shaped and lined up.'],
          ['Shaving & Grooming', '🪒', '20–40 mins', 'A clean, careful shave and tidy finish.']
        ] },
      { name: 'Makeup', emoji: '💄', color: '#B4235A',
        desc: 'Bridal, birthday, party and everyday makeup.',
        services: [
          ['Bridal Makeup', '👰🏾', '1–3 hrs', 'Wedding-day makeup for the bride, family and bridesmaids.'],
          ['Birthday Makeup', '🎂', '1–2 hrs', 'A special look for your birthday or photo shoot.'],
          ['Party & Event Makeup', '🎉', '1–2 hrs', 'Makeup for parties, dinners and special occasions.'],
          ['Everyday Makeup', '💄', '30–60 mins', 'A light, natural look for work or a day out.']
        ] },
      { name: 'Nail Care', emoji: '💅🏾', color: '#6C4BB5',
        desc: 'Manicures, pedicures and nail extensions.',
        services: [
          ['Manicure', '💅🏾', '45–60 mins', 'Hands and nails cleaned, shaped and polished.'],
          ['Pedicure', '🦶🏾', '45–60 mins', 'Feet and toenails cleaned, shaped and polished.'],
          ['Nail Extensions', '✨', '1–2 hrs', 'Longer nails in the shape, colour and design you like.']
        ] },
      { name: 'Beauty Treatments', emoji: '🌸', color: '#00707F',
        desc: 'Facials and selected home beauty treatments.',
        services: [
          ['Facial & Skincare', '🧖🏾‍♀️', '1 hr', 'A relaxing facial, with products chosen for your skin.'],
          ['Home Beauty Treatments', '🌸', 'Flexible', 'Selected treatments at home. Tell us what you would like.']
        ] }
    ]
  },
  {
    key: 'homecare', label: 'Home Care', cls: 'cat-h',
    sub: 'Personal Care · Senior Care · Live-in · Night Care',
    intro: {
      img: 'images/services/senior.jpg', alt: 'Carer supporting a client at home',
      title: 'Compassionate care in<br>the comfort of home.',
      text: 'Hands-on personal care, companionship and round-the-clock support — built around a care plan we agree with you and your family.'
    },
    groups: [
      { name: 'Personal & Senior Care', emoji: '🫶', color: '#E63329',
        desc: 'Dignified, hands-on support for you or a loved one.',
        services: [
          ['Personal Care', '🫶', '1–4 hrs', 'Dignified assistance with bathing, dressing, grooming and daily hygiene.'],
          ['Senior Care', '👴', 'Flexible', 'Specialist support for elderly clients focused on comfort, safety and wellbeing.'],
          ['Respite Care', '💆', 'Flexible', 'Temporary relief care giving regular carers a well-deserved break.'],
          ['Occupational Therapy', '🦾', '1–2 hrs', 'Qualified therapists helping clients regain independence and daily living skills.']
        ] },
      { name: 'Round-the-Clock Care', emoji: '🌙', color: '#6B1E3C',
        desc: 'Live-in and overnight care for constant peace of mind.',
        services: [
          ['Live-in Care', '🏡', '24/7', 'Full-time live-in carer providing round-the-clock support and companionship.'],
          ['Night Care', '🌙', 'Overnight', 'Overnight care providing peace of mind and support during night-time hours.']
        ] },
      { name: 'Daily Living Support', emoji: '🤝', color: '#C2410C',
        desc: 'Company, meals, medication and shopping help at home.',
        services: [
          ['Companionship', '🤝', 'Flexible', 'Caring companions providing social engagement and emotional support at home.'],
          ['Medication Reminders', '💊', 'Daily', 'Scheduled reminders and guidance ensuring correct medication management.'],
          ['Meal Preparation', '🍳', '1–2 hrs', 'Nutritious home-cooked meals tailored to dietary needs and preferences.'],
          ['Shopping Assistance', '🛒', '1–2 hrs', 'We shop for your essentials so you never run out of what you need.']
        ] }
    ]
  },
  {
    key: 'medical', label: 'Medical', cls: 'cat-m',
    sub: 'Doctors · Nursing · Wound Care · Therapy',
    intro: {
      img: 'images/services/nurse.jpg', alt: 'TEHCS nurse in uniform',
      title: 'Qualified clinical care,<br>wherever you need it.',
      text: 'Doctors, nurses, therapists and pharmacist support — at home, in care settings and in the community.'
    },
    groups: [
      { name: 'Medical & Clinical Care', emoji: '🩺', color: '#0B4F9C',
        desc: 'Doctors, nurses, therapists and pharmacist support.',
        services: [
          ['Doctors & Healthcare Professionals', '🩺', 'Flexible', 'Qualified doctors and healthcare professionals for consultations and clinical support.'],
          ['Nursing Care', '👩‍⚕️', 'Flexible', 'Skilled nurses providing professional care at home, in care settings and in the community.'],
          ['Health Assessments & Monitoring', '📋', 'Flexible', 'Routine health assessments and ongoing monitoring to keep track of your wellbeing.'],
          ['Wound Care & Dressing', '🩹', 'Flexible', 'Professional wound cleaning, dressing and follow-up care.'],
          ['Therapists & Psychologists', '🧠', 'Flexible', 'Therapy and psychological support from qualified professionals.'],
          ['Pharmacist Support & Medication Management', '💊', 'Flexible', 'Pharmacist guidance and safe, organised management of your medication.']
        ] }
    ]
  },
  {
    key: 'nonmedical', label: 'Non-Medical', cls: 'cat-n',
    sub: 'Childcare · Errands · Events · Moving',
    intro: {
      img: 'images/services/shopper.jpg', alt: 'TEHCS shopper choosing groceries for a client',
      title: 'Everyday help that keeps<br>life running smoothly.',
      text: 'Childcare, errands, staffing for shops and events, house sitting and moving help — reliable people for the tasks that fill your week.'
    },
    groups: [
      { name: 'Childcare & Family Support', emoji: '👶', color: '#E91E8C',
        desc: 'Babysitting, nannies, school runs and holiday childcare.',
        services: [
          ['Babysitting Services', '🍼', 'Flexible', 'Short-term childcare while parents attend appointments or go out.'],
          ['Nanny Services', '👧', 'Daily', 'Regular childcare including supervision, activities and meal prep.'],
          ['After-School Support', '🎒', '2–5 hrs', 'Collecting children from school and supervising until parents return.'],
          ['School Run Services', '🚌', 'Daily', 'Transporting children between home, school and approved activities.'],
          ['Holiday Childcare', '🌞', 'Flexible', 'Childcare support during school holidays.']
        ] },
      { name: 'Shopping & Errands', emoji: '🛒', color: '#7B2FBE',
        desc: 'Grocery runs, personal shopping, prescriptions and parcels.',
        services: [
          ['Grocery Shopping', '🥦', '1–2 hrs', 'Purchasing groceries and household essentials to your list.'],
          ['Personal Shopping', '🛍️', 'Flexible', 'Helping clients purchase clothing, gifts and everyday products.'],
          ['Errand Services', '📬', 'Flexible', 'Collecting or delivering items and completing agreed tasks.'],
          ['Prescription Collection', '💊', 'Same day', 'Collecting prescriptions on your behalf where legally permitted.'],
          ['Parcel Collection & Drop-Off', '📦', 'Same day', 'Collecting or dropping off parcels and permitted items.']
        ] },
      { name: 'Retail & Business Staffing', emoji: '🏪', color: '#D4541A',
        desc: 'Shop assistants, receptionists, admin and personal assistants.',
        services: [
          ['Shop Assistants', '🛒', 'Flexible', 'Helping customers, arranging merchandise and restocking shelves.'],
          ['Retail Assistants', '🏷️', 'Flexible', 'Customer service, stock support and general retail duties.'],
          ['Cashier/Till Assistants', '💳', 'Flexible', 'Operating tills and assisting customers with purchases.'],
          ['Stock Assistants', '📦', 'Flexible', 'Receiving, organising and checking stock.'],
          ['Receptionists', '📞', 'Flexible', 'Greeting visitors, answering calls and handling admin duties.'],
          ['Administrative Assistants', '📁', 'Flexible', 'Filing, scheduling, data entry and general administration.'],
          ['Personal Assistants', '🗂️', 'Flexible', 'Supporting individuals or businesses with organisational tasks.'],
          ['Driver/Delivery Assistant', '🧑‍✈️', 'Flexible', 'Personnel to assist businesses with deliveries.']
        ] },
      { name: 'Hospitality & Events', emoji: '🍽️', color: '#2E7D32',
        desc: 'Waitstaff, event crew, catering assistants and ushers.',
        services: [
          ['Waiters & Waitresses', '🍷', 'Flexible', 'Serving customers, taking orders and providing table service.'],
          ['Event Staff', '🎪', 'Flexible', 'Guest reception, registration and general event operations.'],
          ['Catering Assistants', '🥗', 'Flexible', 'Supporting catering teams with food-service operations.'],
          ['Front-of-House Staff', '🤵', 'Flexible', 'Welcoming guests and assisting customers at events and venues.'],
          ['Bar/Service Staff', '🍸', 'Flexible', 'Customer-service and hospitality support.'],
          ['Ushering Services', '🎟️', 'Flexible', 'Directing and assisting guests at events and venues.']
        ] },
      { name: 'Home & Lifestyle', emoji: '🏠', color: '#00838F',
        desc: 'Companionship, pet sitting, house sitting and lifestyle help.',
        services: [
          ['Stay-at-Home Support', '🛋️', 'Flexible', 'Present at home for agreed periods to provide non-medical assistance.'],
          ['Companionship Services', '💬', 'Flexible', 'Conversation, social interaction and recreational activities.'],
          ['Home Sitting', '🔒', 'Flexible', 'Remaining at a property while the owner is away.'],
          ['Pet Sitting', '🐾', 'Flexible', 'Caring for pets while their owners are away.'],
          ['House Sitting', '🏡', 'Flexible', 'Providing a presence at a property while the owner is travelling.'],
          ['Lifestyle Assistance', '🗓️', 'Flexible', 'Helping clients organise everyday non-medical activities.']
        ] },
      { name: 'Moving & Assistance', emoji: '📦', color: '#6D4C41',
        desc: 'Packing, unpacking, moving-day help and concierge services.',
        services: [
          ['Packing Assistance', '📦', '2–6 hrs', 'Helping clients pack belongings when moving or preparing for storage.'],
          ['Unpacking Assistance', '🗃️', '2–4 hrs', 'Helping organise belongings after moving.'],
          ['Moving-Day Assistance', '🚛', 'Full day', 'Practical assistance during a house or office move.'],
          ['Event Set-Up Assistance', '🎈', 'Flexible', 'Preparing venues, tables, chairs and guest areas.'],
          ['Personal Concierge', '🎩', 'Flexible', 'Arranging everyday tasks, bookings, shopping and agreed services.']
        ] }
    ]
  },
  {
    key: 'construction', label: 'Construction', cls: 'cat-c',
    sub: 'Plumbing · Electrical · Building · Renovation',
    intro: {
      img: 'images/services/builders.jpg', alt: 'Two builders in hard hats outside a new house',
      title: 'Building your space<br>with skill and precision.',
      text: 'Qualified trades for everything from plumbing and electrics to full building projects and interior finishes — with transparent pricing and reliable timelines.'
    },
    groups: [
      { name: 'Plumbing & Electrical', emoji: '🔧', color: '#1E8449',
        desc: 'Qualified trades for repairs, installs and upgrades.',
        services: [
          ['Plumbing', '🔧', 'Flexible', 'Licensed plumbers for repairs, installations, emergency leaks and upgrades.'],
          ['Electrical Work', '⚡', 'Flexible', 'Certified electricians for safe wiring, installations and compliance work.'],
          ['Handyman Services', '🔨', '1–4 hrs', 'Odd jobs, small repairs and home maintenance tasks handled quickly.']
        ] },
      { name: 'Building & Outdoor', emoji: '🏛️', color: '#B9770E',
        desc: 'Structural work, joinery, roofing and landscaping.',
        services: [
          ['General Building Work', '🏛️', 'Project-based', 'Full building and renovation construction managed end-to-end by our team.'],
          ['Carpentry', '🪚', 'Flexible', 'Custom carpentry for furniture, fittings and bespoke woodwork to your spec.'],
          ['Plastering', '🏠', '1–3 days', 'Skim, patch and full-room plastering for smooth and durable wall finishes.'],
          ['Roofing', '🏚️', 'Flexible', 'Roof repairs, replacement and inspection by experienced roofing specialists.'],
          ['Landscaping', '🌿', 'Flexible', 'Garden design, lawn care, pruning and full outdoor maintenance.']
        ] },
      { name: 'Interior & Finishes', emoji: '🖌️', color: '#8E44AD',
        desc: 'Painting, flooring, kitchens and bathrooms.',
        services: [
          ['Painting & Decorating', '🖌️', '1–5 days', 'Interior and exterior painting using premium finishes and thorough prep.'],
          ['Interior Decoration', '🛋️', 'Flexible', 'Expert styling, colour consultation and finishing touches for your space.'],
          ['Flooring', '⬛', '1–3 days', 'Supply and fitting of laminate, hardwood, vinyl and tile flooring.'],
          ['Kitchen Fitting', '🍽️', '3–7 days', 'Full kitchen installation including units, worktops, plumbing and electrics.'],
          ['Bathroom Installation', '🚿', '3–5 days', 'Complete bathroom fitting — tiling, plumbing, fixtures and finishes.']
        ] }
    ]
  }
];

/* contact-form link that pre-selects a service in the dropdown */
window.TEHCS_BOOK_HREF = function (name) {
  return 'contact.html?service=' + encodeURIComponent(name);
};

/* Which picture belongs to which service: images/services/<name>.jpg.
   Mirrors lib/widgets/service_photos.dart in the app. */
window.TEHCS_PHOTOS = {
  'Domestic Cleaning': 'house_cleaning',
  'Deep Cleaning': 'deep_cleaning',
  'Office Cleaning': 'office_cleaning',
  'Commercial Cleaning': 'window_cleaning',
  'Hotel & Hospitality Cleaning': 'hotel_cleaning',
  'After-Builders Cleaning': 'after_builders',
  'Wash & Dry': 'towels',
  'Braiding': 'braiding',
  'Natural Hair Styling': 'natural_hair',
  'Haircut': 'haircut',
  'Beard Trimming': 'barbering',
  'Bridal Makeup': 'makeup',
  'Everyday Makeup': 'everyday_makeup',
  'Manicure': 'nails',
  'Facial & Skincare': 'facial',
  'Personal Care': 'personal_care',
  'Senior Care': 'companion',
  'Companionship': 'flowers',
  'Medication Reminders': 'medication',
  'Meal Preparation': 'cook',
  'Shopping Assistance': 'shopper',
  'Live-in Care': 'livein',
  'Respite Care': 'walking',
  'Occupational Therapy': 'physio',
  'Doctors & Healthcare Professionals': 'doctor',
  'Nursing Care': 'nurse',
  'Health Assessments & Monitoring': 'personal_care',
  'Wound Care & Dressing': 'wound',
  'Therapists & Psychologists': 'therapist',
  'Pharmacist Support & Medication Management': 'pharmacist',
  'Babysitting Services': 'babysitting',
  'Nanny Services': 'nanny',
  'Grocery Shopping': 'grocery',
  'Personal Shopping': 'shopper',
  'Errand Services': 'errand',
  'Prescription Collection': 'pharmacist',
  'Driver/Delivery Assistant': 'driver',
  'Companionship Services': 'companion',
  'Pet Sitting': 'pet',
  'Parcel Collection & Drop-Off': 'parcel',
  'Moving-Day Assistance': 'moving',
  'Plumbing': 'plumbing',
  'Electrical Work': 'electrical',
  'Carpentry': 'carpentry',
  'General Building Work': 'building',
  'Painting & Decorating': 'painting',
  'Interior Decoration': 'interior',
  'Flooring': 'flooring',
  'Handyman Services': 'handyman'
};
