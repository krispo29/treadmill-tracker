export type ScenicStageId = 'kamakura' | 'kyoto' | 'hokkaido' | 'tokyo';

export interface AidStationTreat {
  name: string;
  nameJa: string;
  emoji: string;
  description: string;
  energyBoostLabel: string;
}

export interface SpriteCropSpec {
  cols: number;
  rows: number;
  col: number;
  row: number;
}

export interface ScenicCheckpoint {
  id: string;
  globalIndex: number; // 1..12
  orderInStage: 1 | 2 | 3;
  km: number;
  distanceMeters: number;
  stageId: ScenicStageId;
  stageName: string;
  stageAccent: string;
  stageBgSoft: string;
  stageBorder: string;
  label: string;
  nameEn: string;
  nameJa: string;
  icon: string;
  imageSrc: string;
  spriteCrop?: SpriteCropSpec;
  stampSrc: string;
  microStory: string;
  coachingTip: string;
  aidStationTreat: AidStationTreat;
}

export interface CheckpointSplitRecord {
  checkpointId: string;
  reachedAtSeconds: number;
  splitDurationSeconds: number;
  splitPaceSecondsPerKm: number;
  speedAtPassKmh: number;
  unlockedAtIso: string;
}

export interface UnlockedCheckpointHistoryItem {
  checkpointId: string;
  firstUnlockedAt: string;
  bestSplitPaceSecondsPerKm: number | null;
  visitCount: number;
}

const ASSET_VER = '?v=20261115j';

/**
 * 12 Authentic Japanese Marathon Checkpoints (3 per city across 0.0 - 10.0 km)
 * Aligned with the 4 Scenic Stages:
 * - Kamakura Coastal (0.0 - 2.5 km): 0.6 km, 1.3 km, 2.0 km
 * - Kyoto Arashiyama (2.5 - 5.0 km): 3.2 km, 4.0 km, 4.7 km
 * - Hokkaido Biei (5.0 - 7.5 km): 5.8 km, 6.5 km, 7.2 km
 * - Neo-Tokyo Twilight (7.5 - 10.0 km): 8.2 km, 9.0 km, 9.8 km
 */
export const SCENIC_CHECKPOINTS: ScenicCheckpoint[] = [
  // ============================================================================
  // STAGE 1: KAMAKURA & SHONAN COAST (0.0 - 2.5 km)
  // ============================================================================
  {
    id: 'cp_kamakura_cafe',
    globalIndex: 1,
    orderInStage: 1,
    km: 0.6,
    distanceMeters: 600,
    stageId: 'kamakura',
    stageName: 'คามาคุระ & ชายฝั่งโชนัน',
    stageAccent: '#3B664E',
    stageBgSoft: '#EAF4F1',
    stageBorder: '#B8D8D0',
    label: 'ซุ้มกาแฟดริปริมหาดโชนัน',
    nameEn: 'Shonan Seaside Drip Stand',
    nameJa: '湘南海岸ドリップ珈琲',
    icon: '☕',
    imageSrc: `/assets/scenic/landmark-cafe-kiosk.png${ASSET_VER}`,
    spriteCrop: { cols: 4, rows: 4, col: 0, row: 0 },
    stampSrc: `/assets/scenic/stamp-kamakura-coastal.png${ASSET_VER}`,
    microStory:
      'ซุ้มกาแฟไม้สไตล์เรโทรริมทางเดินเลียบหาดโชนัน กลิ่นเมล็ดกาแฟคั่วสดลอยคลอไปกับเสียงคลื่นและลมทะเล',
    coachingTip:
      'ช่วงวอร์มอัป 600 เมตรแรก ผ่อนหัวไหล่ให้สบาย แกว่งแขนข้างลำตัวเบาๆ ไม่เกร็งข้อมือ',
    aidStationTreat: {
      name: 'กาแฟดริปโชนันคั่วอ่อน',
      nameJa: '湘南コールドブリュー',
      emoji: '☕',
      description: 'กาแฟสกัดเย็นหอมสดชื่นริมทะเล ปลุกประสาทสัมผัสช่วงเริ่มต้นการวิ่ง',
      energyBoostLabel: '+ความสดชื่น & โฟกัส',
    },
  },
  {
    id: 'cp_kamakura_enoden',
    globalIndex: 2,
    orderInStage: 2,
    km: 1.3,
    distanceMeters: 1300,
    stageId: 'kamakura',
    stageName: 'คามาคุระ & ชายฝั่งโชนัน',
    stageAccent: '#3B664E',
    stageBgSoft: '#EAF4F1',
    stageBorder: '#B8D8D0',
    label: 'จุดตัดรถไฟสายเอโนะเด็น',
    nameEn: 'Kamakurakoko-mae Crossing',
    nameJa: '鎌倉高校前・江ノ電踏切',
    icon: '🚃',
    imageSrc: `/assets/scenic/encounter-train.png${ASSET_VER}`,
    stampSrc: `/assets/scenic/stamp-kamakura-coastal.png${ASSET_VER}`,
    microStory:
      'จุดตัดทางรถไฟสีเขียวครีมในตำนานหน้าโรงเรียนคามาคุระโคโคมาเอะ ฉากหลังเป็นผืนน้ำระยิบระยับของอ่าวซากามิ',
    coachingTip:
      'เครื่องเริ่มร้อนแล้ว! ลองจับจังหวะหายใจเข้าลึก 2 ก้าว และผ่อนลมหายใจออกยาว 2 ก้าวให้สม่ำเสมอ',
    aidStationTreat: {
      name: 'เซมเบ้กุ้งกรอบคามาคุระ',
      nameJa: '鎌倉えびせんべい',
      emoji: '🍘',
      description: 'ข้าวเกรียบกุ้งย่างแผ่นบางกรอบ เติมโซเดียมและเกลือแร่ธรรมชาติช่วงกิโลแรก',
      energyBoostLabel: '+เกลือแร่ธรรมชาติ',
    },
  },
  {
    id: 'cp_kamakura_fuji_cape',
    globalIndex: 3,
    orderInStage: 3,
    km: 2.0,
    distanceMeters: 2000,
    stageId: 'kamakura',
    stageName: 'คามาคุระ & ชายฝั่งโชนัน',
    stageAccent: '#3B664E',
    stageBgSoft: '#EAF4F1',
    stageBorder: '#B8D8D0',
    label: 'แหลมอินามุระกาซากิ & วิวฟูจิ',
    nameEn: 'Inamuragasaki Fuji Viewpoint',
    nameJa: '稲村ヶ崎・富士見岬',
    icon: '🗻',
    imageSrc: `/assets/scenic/bg-mountain-fuji.png${ASSET_VER}`,
    stampSrc: `/assets/scenic/stamp-kamakura-coastal.png${ASSET_VER}`,
    microStory:
      'จุดชมวิวริมแหลมที่มองเห็นยอดภูเขาไฟฟูจิสีครามตั้งตระหง่านเหนือเส้นขอบฟ้าและเกลียวคลื่นชายฝั่งโชนัน',
    coachingTip:
      'ใกล้จบทริปชายฝั่งคามาคุระแล้ว เงยหน้ามองตรงไปข้างหน้า ลำตัวตั้งตรงพร้อมรับเนินเข้าสู่เกียวโต',
    aidStationTreat: {
      name: 'ส้มแมนดารินโชนันแช่เย็น',
      nameJa: '湘南みかん',
      emoji: '🍊',
      description: 'ส้มแมนดารินรสหวานอมเปรี้ยวฉ่ำน้ำ ช่วยคืนความชุ่มชื้นก่อนข้ามเขตสู่เมืองเก่า',
      energyBoostLabel: '+วิตามินซีสดชื่น',
    },
  },

  // ============================================================================
  // STAGE 2: KYOTO ARASHIYAMA (2.5 - 5.0 km)
  // ============================================================================
  {
    id: 'cp_kyoto_shrine_bridge',
    globalIndex: 4,
    orderInStage: 1,
    km: 3.2,
    distanceMeters: 3200,
    stageId: 'kyoto',
    stageName: 'เกียวโต อาราชิยามะ',
    stageAccent: '#B85737',
    stageBgSoft: '#FBF0EC',
    stageBorder: '#E8C5B8',
    label: 'ซุ้มประตูศาลเจ้าริมน้ำอาราชิยามะ',
    nameEn: 'Arashiyama Shrine Crossing',
    nameJa: '嵐山渡月・社頭参道',
    icon: '⛩️',
    imageSrc: `/assets/scenic/landmark-kyoto-shrine-gate.png${ASSET_VER}`,
    stampSrc: `/assets/scenic/stamp-kyoto-arashiyama.png${ASSET_VER}`,
    microStory:
      'ทางเดินหินโบราณเลียบแม่น้ำคัตสึระ ขนาบด้วยต้นเมเปิลเปลี่ยนสีและซุ้มประตูไม้ที่ต้อนรับนักวิ่งสู่เกียวโต',
    coachingTip:
      'เข้าสู่กิโลที่ 3 รักษาความยาวก้าวให้สั้นแต่กระฉับกระเฉง ลงน้ำหนักกลางฝ่าเท้าเพื่อลดแรงกระแทกเข่า',
    aidStationTreat: {
      name: 'มัทฉะอูจิเย็นแท้',
      nameJa: '宇治冷やし抹茶',
      emoji: '🍵',
      description: 'ชาเขียวมัทฉะแท้จากเมืองอูจิ กลิ่นหอมละมุนช่วยให้สมาธิและจังหวะก้าววิ่งนิ่งขึ้น',
      energyBoostLabel: '+สมาธิ & คาเทชิน',
    },
  },
  {
    id: 'cp_kyoto_bamboo_teahouse',
    globalIndex: 5,
    orderInStage: 2,
    km: 4.0,
    distanceMeters: 4000,
    stageId: 'kyoto',
    stageName: 'เกียวโต อาราชิยามะ',
    stageAccent: '#B85737',
    stageBgSoft: '#FBF0EC',
    stageBorder: '#E8C5B8',
    label: 'ซุ้มน้ำชาร่มแดงกลางป่าไผ่',
    nameEn: 'Sagano Bamboo Tea Chaya',
    nameJa: '嵯峨野・竹林の赤傘茶屋',
    icon: '🎍',
    imageSrc: `/assets/scenic/encounter-umbrella.png${ASSET_VER}`,
    stampSrc: `/assets/scenic/stamp-kyoto-arashiyama.png${ASSET_VER}`,
    microStory:
      'ซุ้มน้ำชาเกียวโตใต้ร่มกระดาษสีแดงชาด ท่ามกลางเสียงลำต้นไผ่เสียดสีกันตามสายลมราวกับดนตรีธรรมชาติ',
    coachingTip:
      'ผ่านระยะ 4 กิโลเมตร! ลองสำรวจความตึงที่คอและกราม ผ่อนคลายใบหน้าแล้วปล่อยให้ขาก้าวตามจังหวะ',
    aidStationTreat: {
      name: 'มิทาราชิดังโงะย่างถ่าน',
      nameJa: 'みたらし団子',
      emoji: '🍡',
      description: 'ดังโงะแป้งโมจิย่างหอมกรุ่นราดซอสโชยุหวานเค็ม เติมคาร์โบไฮเดรตย่อยง่ายระหว่างทาง',
      energyBoostLabel: '+พลังงานคาร์บไว',
    },
  },
  {
    id: 'cp_kyoto_yasaka_pagoda',
    globalIndex: 6,
    orderInStage: 3,
    km: 4.7,
    distanceMeters: 4700,
    stageId: 'kyoto',
    stageName: 'เกียวโต อาราชิยามะ',
    stageAccent: '#B85737',
    stageBgSoft: '#FBF0EC',
    stageBorder: '#E8C5B8',
    label: 'เจดีย์ยาซากะ & เสาโทริอิพันต้น',
    nameEn: 'Yasaka Pagoda & Torii Trail',
    nameJa: '八坂の塔・千本鳥居',
    icon: '🏮',
    imageSrc: `/assets/scenic/bg-landmark-kyoto-pagoda.png${ASSET_VER}`,
    stampSrc: `/assets/scenic/stamp-kyoto-arashiyama.png${ASSET_VER}`,
    microStory:
      'เงาของเจดีย์ไม้ห้าชั้นโฮคันจิและแนวเสาโทริอิสีแดงชาดเรียงรายนำทางสู่ครึ่งทางของการวิ่ง 10 กิโลเมตร',
    coachingTip:
      'เกือบครบครึ่งทาง 5K แล้ว! รักษาแกนกลางลำตัว (Core) ให้กระชับ ไม่โยกตัวซ้ายขวาขณะก้าวขึ้นเนิน',
    aidStationTreat: {
      name: 'ยัตสึฮาชิไส้ถั่วแดงกวน',
      nameJa: '京都生八ツ橋',
      emoji: '🥟',
      description: 'ขนมแป้งโมจิอบเชยหอมกรุ่นสอดไส้ถั่วแดงกวนละเอียด ของฝากขึ้นชื่อประจำเกียวโต',
      energyBoostLabel: '+ไกลโคเจนกล้ามเนื้อ',
    },
  },

  // ============================================================================
  // STAGE 3: HOKKAIDO BIEI (5.0 - 7.5 km)
  // ============================================================================
  {
    id: 'cp_hokkaido_patchwork_barn',
    globalIndex: 7,
    orderInStage: 1,
    km: 5.8,
    distanceMeters: 5800,
    stageId: 'hokkaido',
    stageName: 'ฮอกไกโด บิเอะ',
    stageAccent: '#6E5296',
    stageBgSoft: '#F3EFFA',
    stageBorder: '#D4C5EC',
    label: 'โรงนาไม้แดง & กังหันลมบิเอะ',
    nameEn: 'Biei Patchwork Red Barn',
    nameJa: '美瑛パッチワークの赤い納屋',
    icon: '🌾',
    imageSrc: `/assets/scenic/landmark-hokkaido-barn-windmill.png${ASSET_VER}`,
    spriteCrop: { cols: 2, rows: 1, col: 0, row: 0 },
    stampSrc: `/assets/scenic/stamp-hokkaido-biei.png${ASSET_VER}`,
    microStory:
      'เนินสลับสีดั่งผืนผ้าปะติดของเมืองบิเอะ มีโรงนาไม้สีแดงและกังหันลมหมุนรับลมหนาวบริสุทธิ์จากเทือกเขา',
    coachingTip:
      'ทะลุเกิน 5 กิโลเมตรแล้ว! ใช้จังหวะแกว่งศอกไปด้านหลังเบาๆ เพื่อช่วยส่งแรงขาโดยไม่ต้องเร่งสปีด',
    aidStationTreat: {
      name: 'นมสดฮอกไกโดบิเอะ',
      nameJa: '美瑛ジャージー牛乳',
      emoji: '🥛',
      description: 'นมโคสดแท้จากทุ่งหญ้าเมืองหนาวบิเอะ รสชาติหอมมันเข้มข้นช่วยฟื้นฟูกำลังขา',
      energyBoostLabel: '+โปรตีน & แคลเซียม',
    },
  },
  {
    id: 'cp_hokkaido_lavender_farm',
    globalIndex: 8,
    orderInStage: 2,
    km: 6.5,
    distanceMeters: 6500,
    stageId: 'hokkaido',
    stageName: 'ฮอกไกโด บิเอะ',
    stageAccent: '#6E5296',
    stageBgSoft: '#F3EFFA',
    stageBorder: '#D4C5EC',
    label: 'ทุ่งลาเวนเดอร์ & ฟาร์มโคนมฟูราโนะ',
    nameEn: 'Furano Lavender Meadow',
    nameJa: '富良野ラベンダー牧場',
    icon: '🌸',
    imageSrc: `/assets/scenic/encounter-hokkaido-cow.png${ASSET_VER}`,
    spriteCrop: { cols: 4, rows: 2, col: 0, row: 0 },
    stampSrc: `/assets/scenic/stamp-hokkaido-biei.png${ASSET_VER}`,
    microStory:
      'พรมดอกลาเวนเดอร์สีม่วงเข้มทอดยาวสุดสายตา พร้อมกลิ่นหอมอ่อนๆ ที่ช่วยให้หัวใจนักวิ่งชุ่มชื่น',
    coachingTip:
      'ช่วงกิโลที่ 6-7 คือโซนฝึกความอึด (Endurance Zone) รักษาเพซคงที่และสูดลมหายใจลึกถึงกระบังลม',
    aidStationTreat: {
      name: 'ซอฟต์เสิร์ฟเมลอน & ลาเวนเดอร์',
      nameJa: '富良野メロンソフト',
      emoji: '🍦',
      description: 'ไอศกรีมซอฟต์เสิร์ฟนมฮอกไกโดผสมเมลอนสีส้มหอมหวาน ช่วยลดอุณหภูมิร่างกายทันที',
      energyBoostLabel: '+คูลลิ่ง & สดชื่นเต็มร้อย',
    },
  },
  {
    id: 'cp_hokkaido_mount_yotei',
    globalIndex: 9,
    orderInStage: 3,
    km: 7.2,
    distanceMeters: 7200,
    stageId: 'hokkaido',
    stageName: 'ฮอกไกโด บิเอะ',
    stageAccent: '#6E5296',
    stageBgSoft: '#F3EFFA',
    stageBorder: '#D4C5EC',
    label: 'จุดชมวิวภูเขาหิมะโยเท',
    nameEn: 'Mt. Yotei Snow Panorama',
    nameJa: '羊蹄山・雪嶺展望台',
    icon: '🏔️',
    imageSrc: `/assets/scenic/bg-landmark-hokkaido-yotei.png${ASSET_VER}`,
    stampSrc: `/assets/scenic/stamp-hokkaido-biei.png${ASSET_VER}`,
    microStory:
      '"เอโซะฟูจิ" ภูเขาไฟรูปทรงสมมาตรปกคลุมด้วยหิมะขาวบริสุทธิ์ สัญลักษณ์แห่งความสำเร็จของนักวิ่งสายเหนือ',
    coachingTip:
      'เตรียมตัวเข้าสู่ด่านสุดท้ายที่โตเกียว! เช็กท่าวิ่งให้ลำตัวโน้มไปข้างหน้าจากข้อเท้าเล็กน้อยประมาณ 3 องศา',
    aidStationTreat: {
      name: 'ชีสทาร์ตฮอกไกโดอบใหม่',
      nameJa: '北海道焼きたてチーズタルト',
      emoji: '🧀',
      description: 'ทาร์ตครีมชีสเนื้อเนียนอบร้อนๆ หอมเนยฮอกไกโด เติมพลังก้อนใหญ่ก่อนเข้าสู่โตเกียว',
      energyBoostLabel: '+พลังสำรองโค้งสุดท้าย',
    },
  },

  // ============================================================================
  // STAGE 4: NEO-TOKYO TWILIGHT (7.5 - 10.0 km)
  // ============================================================================
  {
    id: 'cp_tokyo_shinjuku_alley',
    globalIndex: 10,
    orderInStage: 1,
    km: 8.2,
    distanceMeters: 8200,
    stageId: 'tokyo',
    stageName: 'มหานครโตเกียว เรโทร',
    stageAccent: '#D97706',
    stageBgSoft: '#FEF6E7',
    stageBorder: '#F3D19E',
    label: 'ตู้ไปรษณีย์เรโทร & ตรอกชินจูกุ',
    nameEn: 'Shinjuku Retro Post Alley',
    nameJa: '新宿レトロ横丁・赤ポスト',
    icon: '📮',
    imageSrc: `/assets/scenic/encounter-tokyo-mailbox-cat.png${ASSET_VER}`,
    spriteCrop: { cols: 4, rows: 2, col: 0, row: 0 },
    stampSrc: `/assets/scenic/stamp-tokyo-shinjuku.png${ASSET_VER}`,
    microStory:
      'แสงไฟนีออนอบอุ่นยามพลบค่ำและแมวส้มเฝ้าตู้ไปรษณีย์สีแดงโบราณ คอยส่งเสียงเชียร์นักวิ่งเข้าสู่ช่วงท้าย',
    coachingTip:
      'เหลือไม่ถึง 2 กิโลเมตร! ยกเข่าให้กระฉับกระเฉงขึ้นเล็กน้อย รักษารอบขา (Cadence) ไม่ให้ตก',
    aidStationTreat: {
      name: 'เครื่องดื่มเกลือแร่ตู้กดเรโทร',
      nameJa: '東京レトロ自販機スポドリ',
      emoji: '🥤',
      description: 'เครื่องดื่มไอโซโทนิกเย็นเจี๊ยบจากตู้กดอัตโนมัติริมทาง ชดเชยอิเล็กโทรไลต์ทันที',
      energyBoostLabel: '+อิเล็กโทรไลต์เร่งด่วน',
    },
  },
  {
    id: 'cp_tokyo_tower_vista',
    globalIndex: 11,
    orderInStage: 2,
    km: 9.0,
    distanceMeters: 9000,
    stageId: 'tokyo',
    stageName: 'มหานครโตเกียว เรโทร',
    stageAccent: '#D97706',
    stageBgSoft: '#FEF6E7',
    stageBorder: '#F3D19E',
    label: 'จุดชมวิวโตเกียวทาวเวอร์ยามค่ำคืน',
    nameEn: 'Tokyo Tower Twilight Vista',
    nameJa: '東京タワー・トワイライト展望',
    icon: '🗼',
    imageSrc: `/assets/scenic/bg-landmark-tokyo-tower.png${ASSET_VER}`,
    stampSrc: `/assets/scenic/stamp-tokyo-shinjuku.png${ASSET_VER}`,
    microStory:
      'หอคอยสีส้มขาวส่องประกายเจิดจ้ากลางท้องฟ้าโตเกียว เป็นสัญญาณว่าเส้นชัย 10 กิโลเมตรอยู่ใกล้แค่เอื้อม',
    coachingTip:
      'กิโลเมตรสุดท้าย! หายใจเป็นจังหวะทรงพลัง หากยังมีแรงเหลือสามารถค่อยๆ เพิ่มความเร็ว 0.2-0.5 km/h ได้เลย',
    aidStationTreat: {
      name: 'โอนิกิริย่างโชยุหอมกรุ่น',
      nameJa: '香ばし醤油焼きおにぎり',
      emoji: '🍙',
      description: 'ข้าวปั้นย่างทาซอสโชยุหอมกลิ่นเตาถ่าน พลังใจจากโตเกียวส่งคุณพุ่งเข้าสู่เส้นชัย',
      energyBoostLabel: '+พลังสปรินต์กิโลสุดท้าย',
    },
  },
  {
    id: 'cp_tokyo_ramen_yatai',
    globalIndex: 12,
    orderInStage: 3,
    km: 9.8,
    distanceMeters: 9800,
    stageId: 'tokyo',
    stageName: 'มหานครโตเกียว เรโทร',
    stageAccent: '#D97706',
    stageBgSoft: '#FEF6E7',
    stageBorder: '#F3D19E',
    label: 'ร้านราเมนยาไตฉลองเข้าเส้นชัย',
    nameEn: 'Finish Line Ramen Yatai',
    nameJa: '完走祝賀・屋台ラーメン',
    icon: '🍜',
    imageSrc: `/assets/scenic/landmark-tokyo-yatai-ramen.png${ASSET_VER}`,
    stampSrc: `/assets/scenic/stamp-tokyo-shinjuku.png${ASSET_VER}`,
    microStory:
      'โคมไฟสีแดงของรถเข็นราเมนยาไตริมทางสว่างไสว พร้อมไอน้ำซุปหอมกรุ่นที่รอต้อนรับผู้พิชิตเส้นทางญี่ปุ่นครบ 4 เมือง!',
    coachingTip:
      'เข้าสู่ 200 เมตรสุดท้าย! ยืดอกภูมิใจในทุกก้าวที่วิ่งมา แล้วเตรียมลดความเร็วคูลดาวน์หลังเข้าเส้นชัย',
    aidStationTreat: {
      name: 'ราเมนทงคตสึสูตรผู้พิชิต',
      nameJa: '特製完走とんこつラーメン',
      emoji: '🍜',
      description: 'ราเมนซุปกระดูกหมูเคี่ยวเข้มข้นร้อนๆ รางวัลสูงสุดสำหรับนักวิ่งผู้พิชิตเส้นทาง Scenic Run',
      energyBoostLabel: '🏆 รางวัลผู้พิชิต 4 เมือง',
    },
  },
];

/**
 * Return checkpoints that fit within the user's selected targetKm goal.
 */
export function getCheckpointsForTargetKm(targetKm: number): ScenicCheckpoint[] {
  const safeTarget = Math.max(1, targetKm);
  return SCENIC_CHECKPOINTS.filter((cp) => cp.km <= safeTarget);
}

/**
 * Return checkpoints belonging to a specific stage.
 */
export function getCheckpointsByStage(stageId: ScenicStageId): ScenicCheckpoint[] {
  return SCENIC_CHECKPOINTS.filter((cp) => cp.stageId === stageId);
}

/**
 * Find the next upcoming checkpoint from the runner's current distance (in meters).
 */
export function getNextCheckpoint(
  distanceMeters: number,
  maxTargetKm = 10
): { checkpoint: ScenicCheckpoint; metersRemaining: number } | null {
  const candidates = getCheckpointsForTargetKm(maxTargetKm);
  for (const cp of candidates) {
    if (distanceMeters < cp.distanceMeters) {
      return {
        checkpoint: cp,
        metersRemaining: Math.max(0, Math.round(cp.distanceMeters - distanceMeters)),
      };
    }
  }
  return null;
}

/**
 * Return all checkpoints passed so far in the current workout session.
 */
export function getPassedCheckpoints(distanceMeters: number): ScenicCheckpoint[] {
  return SCENIC_CHECKPOINTS.filter((cp) => distanceMeters >= cp.distanceMeters);
}

/**
 * Return the most recently passed checkpoint in the current workout session.
 */
export function getLatestPassedCheckpoint(distanceMeters: number): ScenicCheckpoint | null {
  const passed = getPassedCheckpoints(distanceMeters);
  return passed.length > 0 ? passed[passed.length - 1] : null;
}

const CHECKPOINT_HISTORY_STORAGE_PREFIX = 'scenic_checkpoints_unlocked_v1_';

/**
 * Load persistent unlocked checkpoint records for a runner profile.
 */
export function loadUnlockedCheckpoints(
  profileId: string
): Record<string, UnlockedCheckpointHistoryItem> {
  try {
    const raw = localStorage.getItem(`${CHECKPOINT_HISTORY_STORAGE_PREFIX}${profileId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Record a passed checkpoint in persistent storage for a runner profile.
 */
export function recordCheckpointUnlock(
  profileId: string,
  checkpointId: string,
  splitPaceSecondsPerKm: number | null
): Record<string, UnlockedCheckpointHistoryItem> {
  const current = loadUnlockedCheckpoints(profileId);
  const existing = current[checkpointId];
  const nowIso = new Date().toISOString();

  const validPace =
    splitPaceSecondsPerKm && splitPaceSecondsPerKm > 60 && splitPaceSecondsPerKm < 3600
      ? Math.round(splitPaceSecondsPerKm)
      : null;

  const bestPace =
    existing?.bestSplitPaceSecondsPerKm && validPace
      ? Math.min(existing.bestSplitPaceSecondsPerKm, validPace)
      : (validPace ?? existing?.bestSplitPaceSecondsPerKm ?? null);

  const updated: Record<string, UnlockedCheckpointHistoryItem> = {
    ...current,
    [checkpointId]: {
      checkpointId,
      firstUnlockedAt: existing?.firstUnlockedAt ?? nowIso,
      bestSplitPaceSecondsPerKm: bestPace,
      visitCount: (existing?.visitCount ?? 0) + 1,
    },
  };

  try {
    localStorage.setItem(
      `${CHECKPOINT_HISTORY_STORAGE_PREFIX}${profileId}`,
      JSON.stringify(updated)
    );
  } catch {}

  return updated;
}

/**
 * Format pace seconds per km into `M'SS"` string.
 */
export function formatSplitPace(paceSecondsPerKm: number | null | undefined): string {
  if (!paceSecondsPerKm || !Number.isFinite(paceSecondsPerKm) || paceSecondsPerKm <= 0) {
    return '--\'--"';
  }
  const mins = Math.floor(paceSecondsPerKm / 60);
  const secs = Math.round(paceSecondsPerKm % 60);
  return `${mins}'${secs.toString().padStart(2, '0')}"`;
}
