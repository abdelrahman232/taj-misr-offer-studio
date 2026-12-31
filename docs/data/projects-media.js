/* بيانات صفحات المشروعات: صور كل مشروع ومخططاته.
   المصادر: assets/projects (رندرات المطوّر) + data/cutplans.js (مخططات الوحدات)
   + assets/plans (بلاطات Taj Tower 2). اللي مش موجود مش مكتوب. */
window.TAJ_MEDIA = {
  groups: [
    { id: 'towers', label: 'الأبراج' },
    { id: 'compounds', label: 'الكومباوندات' },
    { id: 'malls', label: 'المولات والبلازا' }
  ],
  projects: {
    'taj-tower-1': {
      group: 'towers', name: 'Taj Tower 1', location: 'العاصمة الإدارية',
      tagline: 'برج إداري وتجاري على المحور الرئيسي — مكاتب ومحلات في مكان واحد.',
      cover: 'assets/projects/taj-tower-1.jpg',
      gallery: ['assets/projects/taj-tower-1.jpg'],
      cutplans: true, plates: []
    },
    'taj-tower-2-admin': {
      page: 'taj-tower-2.html',
      group: 'towers', name: 'Taj Tower 2 · Admin', location: 'العاصمة الإدارية',
      tagline: 'المكاتب الإدارية في تاچ تاور 2 — وحدات من 20 م² إلى 538 م².',
      cover: 'assets/projects/tt2-exterior.jpg',
      gallery: ['assets/projects/tt2-aerial.jpg', 'assets/projects/tt2-exterior.jpg', 'assets/projects/tt2-lobby.jpg',
                'assets/projects/tt2-foodcourt.jpg', 'assets/projects/tt2-retail-corridor.jpg', 'assets/projects/tt2-retail-terraces.jpg',
                'assets/projects/tt2-rooftop.jpg', 'assets/projects/tt2-office.jpg', 'assets/projects/tt2-office-small.jpg',
                'assets/projects/tt2-map.jpg', 'assets/projects/taj-tower-2.jpg'],
      cutplans: false,
      plates: [
        { label: 'Admin · البلاطة المنخفضة (7th – 39th)', file: 'assets/plans/tt2-admin-lowrise.js', key: 'tt2-admin-lowrise' }
      ]
    },
    'taj-tower-2-commercial': {
      group: 'towers', name: 'Taj Tower 2 · Commercial', location: 'العاصمة الإدارية',
      tagline: 'محلات ومطاعم تاچ تاور 2 — واجهات تجارية على الدور الأرضي والأدوار الأولى.',
      cover: 'assets/projects/tt2-retail-terraces.jpg',
      gallery: ['assets/projects/tt2-retail-terraces.jpg', 'assets/projects/tt2-retail-corridor.jpg', 'assets/projects/tt2-foodcourt.jpg',
                'assets/projects/tt2-lobby.jpg', 'assets/projects/tt2-exterior.jpg', 'assets/projects/tt2-aerial.jpg', 'assets/projects/taj-tower-2.jpg'],
      cutplans: false,
      plates: [
        { label: 'Commercial · الدور الأرضي', file: 'assets/plans/tt2-commercial-ground.js', key: 'tt2-commercial-ground' },
        { label: 'Commercial · أدوار 1 – 3', file: 'assets/plans/tt2-commercial-1-3.js', key: 'tt2-commercial-1-3' }
      ]
    },
    'dejoya-4': {
      group: 'compounds', name: 'De Joya 4', location: 'العاصمة الإدارية',
      tagline: 'كومباوند سكني بحمامات سباحة وحدائق وكلوب هاوس.',
      cover: 'assets/projects/dejoya-4.jpg',
      gallery: ['assets/projects/dejoya-4.jpg', 'assets/projects/dejoya-4-pool.jpg', 'assets/projects/dejoya-4-poolcorner.jpg',
                'assets/projects/dejoya-4-park.jpg', 'assets/projects/dejoya-4-club.jpg', 'assets/projects/dejoya-4-evening.jpg',
                'assets/projects/dejoya-4-masterplan.jpg', 'assets/projects/dejoya-4-mp-33-zoom.jpg'],
      cutplans: true, plates: []
    },
    'dejoya-3': {
      group: 'compounds', name: 'De Joya 3', location: 'العاصمة الإدارية',
      tagline: 'المرحلة الثالثة من دي چويا — عمارات سكنية حول حدائق داخلية.',
      cover: 'assets/projects/dejoya-3.jpg',
      gallery: ['assets/projects/dejoya-3.jpg'],
      cutplans: true, plates: []
    },
    'dejoya-2': {
      group: 'compounds', name: 'De Joya 2', location: 'العاصمة الإدارية',
      tagline: 'المرحلة الثانية من دي چويا — عمارات سكنية بواجهات حديثة.',
      cover: 'assets/projects/dejoya-2.jpg',
      gallery: ['assets/projects/dejoya-2.jpg'],
      cutplans: true, plates: []
    },
    'dejoya-1': {
      group: 'compounds', name: 'De Joya 1', location: 'العاصمة الإدارية',
      tagline: 'المرحلة الأولى من دي چويا — أول مراحل الكومباوند.',
      cover: 'assets/projects/dejoya-1.jpg',
      gallery: ['assets/projects/dejoya-1.jpg'],
      cutplans: true, plates: []
    },
    'dejoya-residence': {
      brochure: 'assets/brochures/dejoya-residence.pdf',
      group: 'compounds', name: 'De Joya Residence', location: 'الشيخ زايد الجديدة',
      tagline: 'شقق دي چويا ريزيدنس — وحدات سكنية في الشيخ زايد الجديدة.',
      cover: 'assets/projects/dejoya-residence.jpg',
      gallery: ['assets/projects/dejoya-residence.jpg'],
      cutplans: true, plates: []
    },
    'dejoya-villas': {
      brochure: 'assets/brochures/dejoya-villas.pdf',
      group: 'compounds', name: 'De Joya Villas', location: 'الشيخ زايد الجديدة',
      tagline: 'فيلات دي چويا — فيلات بحدائق خاصة على البحيرات.',
      cover: 'assets/projects/dejoya-villas-2.jpg',
      gallery: ['assets/projects/dejoya-villas.jpg', 'assets/projects/dejoya-villas-2.jpg', 'assets/projects/dejoya-villas-3.jpg'],
      cutplans: false, plates: []
    },
    'plaza': {
      page: 'plaza.html',
      brochure: 'assets/brochures/plaza.pdf',
      group: 'malls', name: 'Plaza', location: 'الشيخ زايد الجديدة',
      tagline: 'بلازا تجارية — محلات ومنافذ في الشيخ زايد الجديدة.',
      cover: 'assets/projects/plaza.jpg',
      gallery: ['assets/projects/plaza.jpg'],
      cutplans: true, plates: [],
      placeholder: true
    },
    'strip-mall-1': {
      group: 'malls', name: 'Strip Mall 1', location: 'العاصمة الإدارية',
      tagline: 'ستريب مول — وحدات تجارية بواجهات على الشارع.',
      cover: 'assets/projects/strip-mall-1.jpg',
      gallery: ['assets/projects/strip-mall-1.jpg'],
      cutplans: false, plates: [],
      placeholder: true
    },
    'strip-mall-2': {
      group: 'malls', name: 'Strip Mall 2', location: 'العاصمة الإدارية',
      tagline: 'ستريب مول — واجهات زجاجية ووحدات تجارية.',
      cover: 'assets/projects/strip-mall-2.jpg',
      gallery: ['assets/projects/strip-mall-2.jpg'],
      cutplans: true, plates: []
    },
    'strip-mall-3': {
      group: 'malls', name: 'Strip Mall 3', location: 'العاصمة الإدارية',
      tagline: 'ستريب مول — وحدات تجارية بواجهات على الشارع.',
      cover: 'assets/projects/strip-mall-3.jpg',
      gallery: ['assets/projects/strip-mall-3.jpg', 'assets/projects/strip-mall-3-day.jpg'],
      cutplans: false, plates: [],
      placeholder: false
    },
    'strip-mall-4': {
      group: 'malls', name: 'Strip Mall 4', location: 'العاصمة الإدارية',
      tagline: 'ستريب مول — وحدات تجارية بواجهات على الشارع.',
      cover: 'assets/projects/strip-mall-4.jpg',
      gallery: ['assets/projects/strip-mall-4.jpg'],
      cutplans: true, plates: [],
      placeholder: true
    },
    'primero': {
      group: 'malls', name: 'Primero', location: 'الشيخ زايد الجديدة',
      tagline: 'مشروع من محفظة تاج مصر في الشيخ زايد الجديدة.',
      cover: 'assets/projects/primero.jpg',
      gallery: ['assets/projects/primero.jpg'],
      cutplans: false, plates: [],
      placeholder: true
    },
    'ezdan-mall': {
      group: 'malls', name: 'Ezdan Mall', location: 'العاصمة الإدارية',
      tagline: 'مول تجاري بواجهة رئيسية — محلات ومطاعم.',
      cover: 'assets/projects/ezdan-mall.jpg',
      gallery: ['assets/projects/ezdan-mall.jpg'],
      cutplans: false, plates: []
    }
  }
};
