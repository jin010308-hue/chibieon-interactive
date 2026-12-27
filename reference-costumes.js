// Costumes modelled from the user's reference sheets (qipao, hanfu, lion, Peter Pan, panda, Pinocchio, mummy, nutcracker).
// Loaded before the main script of index.html: nothing here runs until a costume is built, so every helper of the
// main script (THREE, torsoSdf, accMat, paintedSDF, PT, V3 …) is available by then.
// Numbers are photo positions. `sheet()` turns a pixel of the 1500 px wide sheet into app units: the chip ring
// (radius 0.85) gives the scale, exactly as for the kimono. Embroidery is traced from the photo (SF_LINES), not redrawn.
const REFERENCE_COSTUMES = (() => {
  'use strict';
  const PI = Math.PI, ZC = 0.042, GOLD = '#c9973f';
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const sm01 = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const mix = (a, b, t) => a + (b - a) * t;
  // piecewise smooth profile [[key, value]…] with rising keys
  const profile = (pts) => (k) => {
    if (k <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (k <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], sm01((k - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])));
    return pts[pts.length - 1][1];
  };
  const sheet = ({ r, foot, cy, lift = 0 }) => {
    const u = r / 0.85, v = (foot - cy) / (1.64 + lift);
    return { u, x: (dx) => dx / u, y: (py) => 1.64 - (py - cy) / v, dy: (d) => 1.64 - d / v };
  };
  // arms rest at the photo's angle; waving, petting and belly pokes still win (same rule as the kimono)
  const restArms = (l, r) => () => (state.jumpTimer > 0 || state.aegyoTimer > 0 || state.pettingStrength > 0.03 || Math.abs(state.bellySquish) > 0.03 ? null : { l, r });

  // ---------- traced line art ----------
  const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  const SF_LINES = {
    hfPanel: [-260, 2220, '7LBT7GBQ7CBT7ABi72C16eCW6TCz6TDJ6hDz6GEF6AEN66EZ66En6DE_6OF66eFC6iFH6iFQ6XFz6bFx6oFg6wFK6zEx6vEl6aEg6YEb6ZEV6nEO71EU7DEi7IEy7IFA7BFX71Fp6bGI6bGU6VGb6LGe5_GS5uGM6GFZ6FFR6AFP5fFR5aFQ5WFI5REv5MEp5CEs4kFA4dFB4AEc40EW3xEY3oEj3YF93RFF3LFF2wEy2iEt2eEx2aFP2XFU2SFV1yFQ1tFS1sFX2FGN2BGR1bGl1YGq1bGw1oH22AHC2iHH3JHA3ZHV3vHl42Ho48Hm4VHV4lHC5MHK5nHG6RGz6aGm7LGR7VGS7aGg7hGn7pGn7zGh86GR85GJ80GB7pG37cG17NG27IF_7YFO7aEu7XEd7NEG6_Dl6wDX6-DI7ED87LD97SDF7SDL7MDZ7ODe7UDi7cDh7nDa7xDI7wD67rCq7kCg7VCU7VBn.1Z8G1F8o1C941K9X1oA51rAG1qAS1fAp1EBR17CA14CB0-C50nBb0jBa0eBj0aB_0dCV0aCZ0JCi0ECq0BDU0IDe0RDh0dDb0eDU0XDH0bD90jD60tD70_DC16DP17Da11Ds0jEG0ZEY0TF00XFV0rG50KG303GC00GK00GY05Gf0EGj0PGg0RGb0QGP0XGM0lGO1GGe1MGe1OGc1DGL1HGF11Ft0lFE0kF00lEq0vEY12EQ1EEN1PER1WEZ1XEf1UEk1DEl16Et13F91AFP1DFN1HFB1ZF71nE_1wEk1wEX1rEK1hEA1PE11MDx1WDa1aDF1YCr1LC91NBl1VBU1jBC20A-2QAv2eAy2mB02wB933BU33Bc2-Bm2mBu2XBs2SBj2ZBW2VBR2QBP2DBV24Bn26B-2FCA2WCJ2lCL31CI3FC83OBw3UBa3VBQ3SBE3CAr2_Aj2NAX2NAS2ZA92X9q2N9b1z9I1n921f8m1c8M.4F0M4B0R4L134H1Z45203x2G3G342y3e2p3z2j4K2f522m5Y346C3C6K3H6L3I6H3E603H5_3-6p4Q7D4k7P4o7U4o7Y4h7W4O7G3J6c2o6B2W5q2C522A5I2M5y2d6P316o3g7E3m7L3g7Z3H7m33842_8T378t3H913W973o973_934B8p4B8a478V408T3n8f3f8g3U8Q3V8B3j7z3v7v4A7y4S864h8I4-8b5N9O5V9p5VAV5SAl5HBE50Bh4pBw4PCH39D32sDJ2cDd2ODx2GEN2GEQ2OEU2SEd2WEf2eEb2_E63CDz3WDp3oDk47Di4LDl4mE64rE34tDw4zDv5FEA5NEE5VED5dE85jD-5kDo5iDb5aDN5KD94wD34sC_5eCT6AB_6NBm6aBR6rAr6zA56z9j6u9D6h8e6Z8Z6Y8g6h9T6hA56WAn6BBN5tBn5NCH4rCe4MCp42DA3DDX3DDT3ODJ3tC_4OCj5PBy5oBY61B96EAg6JAM6M9y6L9Q6I92658P5T7G5Q755S6q5Y6d5g6U5t6Q626S696a696l666o5y6m5u6o5q6u5r6_5-7C6E7G6R7D6c726i6t6l6f6j6P6Y606R5t6G5m635i5r5i5Z5p5I5_5C5-5D5r5X5P5b565V4t5G4j5D4M544C4-4E4k4a4f4p4T564P5N4T5f4f604g6J4v6m4w6w4u6-4k6x3x6H3Z5n3Q5U3L5D3L4i3T4B3i3i4Z2c4l2B4r1Z4m184W0b.4M2B4M2F4D2b3o373J3s384J32573E5w3C5x325d2w562t4e2x4E373n3K3P4C2J.7M007K037O0Y7P03'],
    hfLapel: [-731, 1060, '0dRf0ZRj0WS60aS90lS40rRu0mRj.0nQG0eR70tRL0zRW10Rm0_SD0wSW0kSn0eSo0bSh0VSc0QSe0JTN0UTL0WTO0NTv0DU209UV0AUY0LUc0NUk0HUy03V700VO03VS0AVR0FVG0QVG0dUs0mUE0bTj0nTO0mTB0zSw17Se1IRq1HRW13Qm0oQQ.3bAw3RB23NBO37BX2-Bp2-Bz33C53CC53GBx3IBw3RC13WCC3SCM3CCX3CCi37Ct3ACx3YCg3iCN3kC03aBc3dA_.4g1X4S1k4N1v4A23432E422O4J2M4P2Q4T2a4R2i4M2q492t3y343o383k3J3l3S3f3a3b3n3a443R4F3N4V3I543Q5E3R5O3a5M3d5P3X5e3L5t396E2_7B347Y3Q863L88367y307-338O388Z398q368x2x912t982o9P2n9m2vA235A738AF2sAj2zAx2dBe2ZBz2ZCI2jCw2iCy2aCz2YD72jDh2XE32MEH2KEP2KF62OFB2bFC2eFG2QFY2OFl2PFv2DGB24GW1zH423Hi1-Hu1-IB24IP28IS2EIP2MIC2TIG2eIs2fJG2VJf2OJn2JJn2DJc21JV1_JC25J72JJB2OJ92TJ12SIw2KIl24Il20IV1tIY1mIj1kIw1hJY1lJt1dK61gKL1bKY1ZKu1mKZ21KL2CKJ2FKR2AKc1xKt1lK_1iL41jLF1pLM1vLN28LH22Ld1xLl1hLw1bLs1TLc0yP51BOs1SOh1YOg1ZOl1TOy1IP91DPM0zPO0uPU0sPj0uPp14Pw1JPu1NPz1NQ41JQB11QQ11QU14QV1IQT1TQW1WQT1WQF1fPs1fPT1ZPD1lOr1lOY1zOB27Nh29ND23Mt23MZ1tMB1-M32CM42HM22JLq2ULT2VLL2QKr2SKd2RKR2WKE2WK22kJh2sJ32rIW2lIH2nI52hHt2gHl2kHf2yHY31HN36Gp2xG731Fv32Fi3BFV3MF93VEX3SE13JDL3KDD2-Cu2kCY2fCF2hBu2sBS31BB3VAm3oAM3z9-449S44963x8U3m833D7N3671386h3E6R3a5_3v5h3_5g3x663r6E3d6N3U6o3Z6x3g6x3l6r3k6h3p6e3u6h3_6w3_733y7A3j7M3d7W3f7h3n7l3r7k407a4H6v4G6h436H4865465n4C5b4B5Q4O4-4V4P4T474M3j4P3X483F473B4B374M394V344j2d4l2P4k2E4X1y4i1d.1aMf1fMi1nMt1vNP1vNi1qNz1mO51fOA1PO01DNd1FNW1LNU1TNd1aNf1kNV1kNF1gN81bN61QND1KN7.2jF_2mG32kGE2NGe2KGo2NGv2SGx2kGn2pH72OHa2MHb2FHV2AHK28Gs2AGa2EGO2LGE2bG1.37Dj3BDn3GDy3IEe3FEv39F630FJ2wFM2iEw2YEj2XEd2bEW2gET2uEc2_Eb36EU38EN35EI30EF2oEC2iD_2nDp2_Do.2qDA2uDB2-DL2zDP2rDL.3M8R3d8W3i8b3q8s3v9I3t9g3jA43XAK3PAQ3LAN3IAG3M9z3L9s359j309Z339Q3I9G3O9H3V9R3b9O3a963I8o3I8V.423l4A3q4J444N4F4N4W4952415B3v5D3q593k4y3W4u3S4l3X4c3d4X3i4X3w4d414Z474M474H424E3n4B3k3-3p3r.500d4r0u4e144U1A4Q154H1Z4g1J4y0s.54005104560H5703'],
    hfCorner: [-975, 2640, '1m0t1b1N1l18.3I0136002x052f0H2W0U2O0q2J1L2P272M2C2A2G1-2P1o2l1l2_1l3G1s3R1-3W2A3T2K3F2J35292t292m2F2h2M2g2S2l2W2s2Z382V3S293x1v441f411Y3y1L3f1M3A1J2k1D2Z192b132t1A38153Y1E3s1b4D1p4L254F2W3x2W402H4L284U214W1C4X0u4R0i4D0a3o0Z3d0h3G003n004R0H4b0Z520l5B175D1U581p57245E2N5b2R5c2W5X2Y5O2U4v2M4d2p3y2z3C2x2W2e1W2h1M2z1N391G3D193J0q3M05.0Q4H0U4H0k4b0y4k1N4o1k4n1-4s224w1L4z0r4x0j4t0Y4h0R4S'],
    hfBandF: [-888, 3166, '070u050_061A0E1f0Y230V260N270224002L032R0O2Y0j2Z102R1A2K182E0z28112318231T2A1j291v2J222O1f2M1c2O1g2Z1w2o282v2O2y2k2z2x2u2x2n2m2a2Q2O2y223G1f3E1Z341U2e1P2o0e2l0X2b0Y2H0j2C0i1_0U1y0A1v021q001b0A1Q0T1L0X1C0W120E0z090u090p0G0i0j0e0q0Z0s0H0p.1w0W1w0a1o0h1m0c1s0W'],
    hfBandB: [-880, 3185, '7I1c7D1m75267A2S7F2d7S2s7h337v3A7Y2l7J2L7H297O1g7M1c.7237733Y7B3I7H3G7P3H7m3Q8B3f8t3p9G3n9W3i9n3aA73IAE3HAK3KAU3YAi3kB23wBI40Bf42C640Ce3oCs3mC-3pD742DF44DL3_DO3tDN3lDK3eD83WCl3VCE3cBw3SBu3PBv3LCU2rCh2cCg2VCM2NBm2MBo1cBk1RBf1QBO1VB31hAm1eAi1bAh1QAT14AN11AG159x1X9e1e9b1e9T1U9E1K8_1F8v1R8q278m298D2380287_2D8A2V8c318b388D3H813J7i3E7F317631.EK3tEQ40Ea41Ee3-Ek3mEz3hF73jFg3-G242GR40H13mHN3QHY3MIC3lIn3rJ63pJb3gKH3MKS3PKa3eKb33KP2xKM2sKb2LKb1yKR1YKM1UKF1XKC1cKB1mKJ2DKF2TK62hJd38JS3CJF3CJB39JB35Jd2VJl2DJj22JZ1_J622Iw20Is1tIq1MIn1BIj17IY19I31XH-1ZHp1SHj1HHQ0zHH0vH01GGw1UGg1fGc1fGA1RG21PFx1QFr1nFu24Fs2GFI2NE_2VE_2cF42iFn3HFr3MFr3RFR3eEw3VEd3XEQ3eEL3m.0H0P080R040W000v030-0B0z0F0s0L0W.08290A2I0H2S0O2X0Z2a0s2Y182P1O2D1V2C1a2F1t2g272s2L2y2n303j2r3-2r492z493C4G3G4O3E4V354V2v4P2n4C2f3f2e3q2X4a1s501d5P1c5V1g5Y1m5J205K275P2E5d2J5z2B6D2K6K2H6O2D6J1_6N1m6L1l6G1m5z1_5u1y5s1n5m1d5S1T571R4e1f4b1Z4a1C4W194R194I1G4L1d4G1q491_3u2G3X2X3X2h3K2l3B2k2l2T2j2O3T1t3d1i3e1b3T1T311M2z1J350h320W2v0V2P0g2I0g2B0X290F25041_001u041f0P1Y0V1S0T1D0E160E0s0q0o0t0b0t0V0z0L1k0N1y0B22'],
    hfCrane: [-746, 2563, '0A00030H000e04120F1T0e270Z2L0I2a0C2k0B2u0J3A0W3K0j3K0u3F16311K2z243A2q3V3c3U3o3P3q3L3p303Q2h2_2C2m222F1_2A1x2X12390O3A0I340I2L0c2F0l2A1B231U1u1f1f1i1W1f1P1X1L1J1J0z1C0l0h0O0I01'],
    hfCloud: [-932, 2781, '1E1K191M0a1o0J1v021x0023042B0F2K0S2L0S2H0I290I240X1y191T.3W0o390v2z142v1D2-1H3K123S103f123n193s1Q3q1e3l1m3b1u3V1t3L1l3F1r3F1_3J273R2B3b2B3n273_1v461f471M43163y0z3n0s.0l2D0t2J1O2N1h2e1s2j242j2P2b2X2c2c2h2k332v3K3C3Y3b3g403e4b3V4x3q5G3s5Z3j5k3P5r3H5y3F693G6E3K6M3j6Z3z6r47794D7T4C7y458v3i9I3c9T3dAO3wB03_BZ3uBl3nBq3iBm3fBL3hAm3YAU3Q9j2x9M2p8y2n8N2v8G2u882l872e8O2A8P1u8F1X821M7j1F7X146E0i620m5V1B5G1U5C1g5D1_5H2B5U2P5m2X602X6D2U6R2K6Z276c1u6Y1g6P1W6D1T631V5_1Z601f6D1p6H1y6C275_2F5n2D5c265X1y5Y1k5i1R6A146V0x6s0x7C177Q1W7y1l851_832D7w2N7Q2P7C2X742g6-2u6-34713C7B3N7U3V7g3U8a3494319Q379l3K9n3P903R7g3w773w6o3n6f3f6W3Q6S336K2y632w5g2_5W375K3U5C3Y553W4x3I54365Q2u5P2n5G2j582l4r2z4M3E3v3K3h3K3O3G3C3B31332y2u2t2V2a2I2Z2B2h1g2e1Q2U1D2E17211A1u1H1o1T1k1m1l1v1q201v232121281x291q271n1z1r1t1n1r1b1v1Q1_1K2A1G2I1H2R1Q2U1b2S1x2I2E2A2N1_2S1p2R1V291N260q28.7F2s7P2h7b2h7g2k7m2u7y2z7-347p3F7b3I7T3H7F35.2P002G001_0B1d0X1T0o1Q0-1U0x1a0i1r0Q2N04'],
    hfCuff: [-1498, 1749, '4QGH4TGN4aGM4UGH.4eE54bEB4YEb4IEx4HFA4OFF4gE_4oE-4yF152F954FH51FM4pFW4mFd4nFi4qFm50Fo5FFl5MFh5OFa5LFL5LE_5FEr57El4mEb4oEG4kE7.2xBw2wB_32CJ2-CZ38D33IDA3UDC3qD33-Cq3-Ci3vCZ3nCV3lCk3hCr3WCv3PCt3JCn3HCg3QCN3QCA3EB_30Bv.3L9y36A32yAD2uAP2vAa2yAf31Ag37AV3JAK3OAN3PAV3aAS3fAV3kAg3iAs3dA-3SB33RB83dBV3lBZ3xBY41BU44BI43B63zAu40Ah3-AS3tAE3iA43T9y.1l6-1k721r7M1l7k1l7x1p83248M2Z8B2i832n7x2o7q2m7i2g7c2b7b2Z7f2Z7q2R7z2J81287-227u217p2F7Y2D7K1_741q6z.254R214W1z4l1_551n5O1i5Z1i5h1n5q1u5s1x5f215X2C5V2L5b2S5j2Y5y2V642G6F2F6L2T6h2d6j2o6f2t6X2m682p5q2o5d2d5L2F532D4-2H4l2B4U.0V2L0R2P0Q2V0W2p0V3D0a3P0w3q0t4M0x4S114S1J4L1P4E1Q3x143t0-3f133X1I3Q1O3K1S3C1S311O2w1I2v1H361C3C133H0w3F0o330x2l0w2c0d2O.0-000W0E0O0M030-001F051a0F1x0V291F2Q1R2Y1j2t1s3G1r3Z1V4C1S4X1C5G1B5m1L6F1W6W1l6l236y2d7D2q7N327i387x3A8D378T328g2s8t2n8u2Z8h2D8b288c268i269H2D9J2W9C2d9G2N9_2LAK2bBC2iBP36Bk3fB_3xCB48CQ4KCj4PD64MDO4CDe46Dg3oDe3PDN3KDR3IDZ3UE93vDz3_D-3zE93lEc3iEq3-Fq4CF-4gG75KGG5YGF5XGC5BG14JFo47Fg3yFR3vFI3vF23zEn4eDa4gCz4bCc4GC83iBi3CBT2yBJ2iB02dAr2YAR2dA12m9l369H3A9F3B9H3B9b3E9j3L9n3R9i3P9P3I983Q8P3P853H7b367J2P6l1z6a1l6R1T641O5o1P5D1a4t1y4J2244273Z23331u2f1p2Y1b2N1L2E0n210Y1t0F1c0B1K0E120d0Q0p0H0q0f0X0y0W170d1G0l1I0p1F0q120v0y140v1B0y1H1L141a0_1l1E1-1P221W1-1R1k1X1K1V101M0p0_0e14081201'],
    hfCollar: [-338, 1092, '2u8Q2u8S2_8X2y8h2-8l3E8l3S8i3W8s3a8t3b8o3X8W3N8I338H.4B7F3-7R3q7m3m8Z3i8z3Y9P3I9j309u2i9x2Y9v2N9n2I9f2H9Y2M9J2R9E2Z9E2X9R2j9h2s9f2x9U2w9L2t9E2g942X8s2S8r1-9F1y9L209b1h9Z1a9b0nAH0hAO0hAT0nAT0rAP13A31L9o1b9h1m9i1r9o1a9t1EA71CAD1IAK1MAL1oA71tAA1vAM21AJ27AK2FAF2SAH2iAE34A33T9m3l9L3y8k418j488t4A8p478c488X4R8X4i8M4l8H4k8D4f8B4N8C4B8H428D437b.219i289p269u1_9n.4f6o4G7Q4F7c4I7p4O7u4Z7x4u7v4_7q537i507c4x7d4p7k4g7n4Y7l4T7e4S7U4W7J4f784m744x7E5F7O5I7Z5E7o5G7r5K7p5Y7T5Y7M5H785B6z536r.5i5t5P675O6D5S6L5g6S646J6A6P676V5u6a5e6X5R6h5P6o5Q6v5W745c785v6z646_696-6D6v6A6k6F6X6J6T6Y6P6U6K646B5r6C5c665b625j5y.5o6s5r6l5y6m5u6t.7W4O7P4O7M4Y7C4p7D4-7L59755g6p5n6Z5f6a5b6q5K6z5G72566_4v6s4q6l4s6M5G6L5N6S5c6L5b6A5R5-5Z5z5d655d675o6I5v6f5z725y785v7c5G7h4i.6k576n566r586s5F6l5E.7Z437S3_7L477V49.8W3s8S3y8V418Y428d3_8e3w.8M2u8H2w8539863I813Z7n3a7f3j7j3k813c8A3h8A3q813y7v4F7y4T844Z8C4X8L4L8E4K834884458T3l8p3j8y3Z8b3Y8E3Q8C3I8L3A8Q2_8Q2w.8W2c8T2h8V2k8h2m8j2p8b2y8Z368b3D8h3J8q3K963D9E369G319E2w8_2p8u2f8i2d8b2Z.8r2w8u328q368m368l31.8f2S8w2K9G2Q9U2Z9Z2V9P2B9H249N1x981q.9L1a9J1h9Q1k9R1d.9d1E9X1O9g279g2d9s2K9q219s1uA31lAO1hAV1YAH1ZA31U9u1e9o1e9l1a9g1I.Ak00AN0F9-0nA00pAF0lAJ0qAK14A00z9z12A21AA71CAH1BAO1JAd1NAv0_At0fAo0UAq06An01.3I4P3C4Q304i2u512i5C2j5H2u5S3E5S3L5J3U5I3I573D553758345J2_5J2w5D2x58384u3L4w3X513N4p3J4d3O4Z3Z4k3c4l3d4i3V4X.0021002G0D2O0J2X0Q2W0T2Q0P2J0629.1N1b1W1j1a1j1X1d.061P031l0F1h0U1l0c1i0Y1Y0K1M0C1K.0-0t0t1P0n1d0h2R0l320s3I153a1T3l213o1t4C1x4W224e2C4e2U4L2h4E2j452b4A2Q4C2F4J294I274E29462J3q2O3m2b3k2v3r303z373w3E3y3Z483b4J3r4i3s4o3o4w3u4y3z4l3y4S3I3P2z352v332s352_3H2z3T373V3F3a3L3g3J3l383k2r3c1W3Y1F3Q133D0x2x0z2j1B2V1T2Q1o2Z1v2l1s2r1o2v1j2v1a2n1U2n1M2r1K2_1S3E1a3H1h3H1p3A1w2-222x2G2-2N362M3B2C3I2F3P2R3P2a3E2V2-2G2m2H2i2N2h2N2e1-2Q1q2B1h221R211M1s1F1u1C1-1E251K2F1K2J112X0x2V0z20121i111R1417130x.1T321a2_1d331a371W37.1S2F1Y2A1e2F1Y2K1U2I.0L0X0B0a090k090x0I120L0_0L0r0U0j0Q0b'],
    hfObi: [-334, 1851, '000g020i0c0i0n0g0y0i1V0h1Q0X1E0O160K0q0I0h0K0J0Y060b.1b0S1d0Z1s0W1x0h240i280e280Q2G0L2N0K2c0S2j0h2y0i310e2z0Q2p0D2b042O0029011l0A1f0F.1g331m3G1x3O2N3S2n3G2w342y2y2t2v2b352Q392F37202u1y2y1x371s361j2-.2G2c2x2f3G2d.0J2c0G2h0H310E3E0E3c0H3e0o3d0r3Y0p2o0d2c.7R0b7V0o7f0r7k0l7o0X7t0Q7_0L860K8G0Q8O0k8Z0t8e0r8p0g8s0i8w0s950q9F0v9M0u9O0j9X0d9g0f9p0b9t0c9u0i9l0o9m0t9q0v9z0uA90lAJ0kAL0iAJ0bAE0XA30V9j0J9T0H9C0K8v0S8o0Y8l0T8m0H8h0A8P0388007_017k097W0O.8W0W8a0a8X0h8S0d.9z2y9v2r9q2o9g2o9T2t9F2m962l8m2t8d2t8V2_8K2z88347y327Z2t7V2v7U307X3B7f3J843R8H3O8W3D8m3D8z2-9O369j379w32'],
    hfShoe: [-149, -79, '5b195J1B5D1L4w1e4v1c4y1R4u1N4f1X4D1a441e3v1V3b1S3a1W3c1a3n1d3q1l3_1q4h1n4r1i4b1w47253s253b20391c341c2-1k2t1l2o1j2i1b2d1d2Y1p20221r231k2B1g2A1b221V1_1O2610240o2F0G2J0C2N0F2P5Y2P5b2L5a2A5K2L5G2L5X245b1z.000303061h0B2A0J2G0H2Q072X053g075Y0D5b095a025X000400'],
    qipaoFront: [-114, 1713, '8cKh8bLB8mLP.AvEpAsEzAuFbAgG4.BOCKBDCRAzCpAnCx.5c6n5V6-5T7G.932L8_1_.8LGq8UGP.4kJ04ZJB4LJE.97J79DJG.78Gx6sGt.3U1l2q1d2T1R.7LGi7LGd.6AGw66Ge68GL6KFz6NFm.7AGz7IH8.6951605Z655u6G646T696l656t5v6r5c.BA98BT9PBa9wBXA8BRAEBGADBDA5.90I29BIK9wIZ.9M3o8j3q.Br0nBc0lBP0a.8v478q4M8z4z.7wG786GX83Gk.8mI78_I2.86Fx8RFv.2z16381E3b1N.AQIpAfIsAvJ0BiJr.2v6A2v5f345M3F5C3R573y53424o4G4V4d4F4s4D5Q4M5j4a5u4q6950.4KJE3CJa.2JJI2EJ91lIn1WIM1KHr.7sEj8LEp8hE_.4OLC4gL558KY5YJl5cJP.7YGq7MGk.2LJJ32JR3CJa.7jFj7uG3.7AGD7CG17NFx.6NFk5yFY.8KGq83Gm.8D4X8L4o8W4z8d508y4-.01HY0WHa1JHq.A6H_A0Hu9pHr9aHu9THy.B998Ax9BAR9S.8UFv8hG7.8kE_8_Ez9ME_.9I1f9U139m0Y.7iFh7XFh.6IJM5_JJ.6IJM6sJ97AIy7HIp7MIX.6IJM6GJX6IJq6RJy6iK26rKK74KT7TKR7tK68KK08VJl.85Fx7xG3.1R6o0l6P0T6O.7XGB7PGJ.9M2P9k2yAm3yAu4OAs4ZAn4dAQ4UAC4V9q4-9b579H598_4-.AOIp9zIa.4SJn4IJ_3BKs.7hEE7IE76uEE6YEC6NEH6DET69Eo5xF95xFW.2iLE2nKu2xKZ3OJy.8nIS8tId8xJ5.2kLF3KLD4FKv.BD83BH8ABH8VBA97.4MLC4HKw.7LGb7NGL.4HI-3kJ13CI-2tIt2OIZ27IH1zHv1yHg23HO2EHD2WH92gHD2jHM2fHf2oHo36Hl3KHY3OHF3MH23DGq2wGc2aGW2LGX1rGk1WH61KHq.7PFx7XG8.7YGs7VH47JH8.8k1k8p1s8z1z.9L2N942M.8C4X7m4a7W4W7F4M6w3z.AXDTAhDIAnCx.AgG6B1GPB9GkB2HNAiI6.936o8y6_8k768K777l6_7N777179.970g8v0X.8VFb8gFN8jF1.3j6Z3g6s.3g6u4H7N4d7V4w7U5R7I.9zIZAGIB.0UIl0YIw0hJ518JL1qJT2CJP2JJJ.3V1k3b1N.7IH975HZ76Hm7EHy7eIL.9OE-9eEL.ACEIAREB.92I09SH-.5NJK5DJU4nJl.AvEmAuEM.7eIM7NIW.4hKL4nJn.BaIwBuJVB-JuBzK7BvKCBlKDB2K2.8oKS8dKg.3i6X3G6Q2v6B.8UGP8cGK8hG8.AuELBADsC5Cq.7AGw7JGk.BWCbBPCK.BWCbC7CICMCHCRCMCQCaCDD9BzDj.58HN5wHQ.8jG792G09CG49LGJ9SGl9ZGt.BzDkCBDyCAE4C4ECBWEaAxEo.2z13390u3u0l440m4H0x4K194D1J3b1N.6CGx6sGt.5KFv5TFh5wFY.5KFv55F-4uGE4uH157HM.8_H_92Hk9ZGv.9FJ-9DJJ.9rGf9iGq9aGt.5xHR6CHz6YIC73IO7BIW.5T7I5r7c6I7i6j7Z7079.AtELATEB.8_1z9I1g.AxKIB2K2.57HN4yHj4yI04kIE4fIR4kIy.7R1l6s1Z6e1a6I1j661u5-275x2j.7GFL6uFM6hFT6OFk.ACAF9f9-9L9u909s8V9_85AI7wAV7mAr7iBL7pBo85C88OCG8bCH8uCD98C39FBt9IBb9EBL96BE8zBF8oBh8fBk8RBi8IBa8BBM89B38EAn8VAU8sAK9IAK9iAWA8B0AIBQARCFAMDIATDT.9M2M9t1yAD1WAE1J9-1G9x1CA50JA200.9TH-9bI3A0I5A6I0.5_JI66J46NIu73Id7BIW.88FZ7wFY7jFh.88FZ8SFb.88FZ85Fv.946n9L6d9W6K.6v3z6d4B6L4E5x465e3r5X3c5X3C5g2x5w2m.4KJC4IJ0.A2EG9fEJ.0WIk0pIl1WIw.AQ9SAN9MAP93AX8hAq8JA_88BB83.7BIW7LIW.3OJy3EJm3CJa.8vJ78kJa8WJj.7BGE7NGJ.96J78yJ7.8h3r8D4W.5eJN5-JJ.A8I0AGIA.7uG77YGA.1S6p1f76277E2e7A3G6y3f6u.AnCxAiCnAgBHAbAoAdARAs9sA_9hB79eBE9gBJ9mBK9w.AHIAAgI7.7iEF7qEi.6r2P6v2b732l7E2p7T2m7d2P7T1n.8kI98mIR.7fIL8jI7.8k1h8m0s8q0c8v0X.BaItBnIeBlIVBeINBOIEAiI7.8VJj8PJa8PJC8eIa8kIS.9sGeAfG6.ATEAAXDV.AOIrAZJb.5PJJ5LJ85FJ24lJ0.2t6B2P6Y236i1U6o.6sGt6uGX78GE.5xHO5-HD6AGz.9OE_9cFE9jFU9kGU9rGe.8oKR8jKE8qJ-.6r3x6s3v.00HZ0EIM0TIk.82Gl7aGq.6A506h4v7B547P5F7Z5U7g5y7l638Z6c8y6i936n.7IFN7XFh.2z0c2k0m2b0_.4iIz4KI-.8h3o8O3K8M2-8V2l8-2c932N.9xIa9sIi9uIzAAJgAYK7AvKK.A9EIA5EG.7iEC7wE08GDq8SDd8mDX92Dh9EDw9WE29eEI.9OKy9UKy9bKr9iKK9YJY9RJO9EJI.7XFh7PFv.3i5p3r5k425k4D5v4G654E6H476Q3y6W3k6X.4TJn4lJm.ATDTADDhA4EF.5QJK5bJN.2x152e15.AQ9TADAF.2e152X1D2T1O.7pEl7PE_7IFK.8SFu8UFc.7U1l7m1d831a8j1j'],
    qipaoCloud: [-678, 2833, '1O2U1W2a1g2a1m2T1q2I1l1w1c1o1S1k1G1o161y0w2e.0w2h172-1P3B1v3D2N2-2W2z313R3J3Z3d3d3v3d4H3W5C375i366I3D.7E3F6g3K6L3D.442L402A3r243f293Y2I3W2U3a2f3u2y4A2y4P2t4l2Y.001v032C0G2S0V2b0u2f.2x0n2s1N2d1f2S1h2F1f221S1_1D22122C0-2J13.011u0N1o0X1h0e110n0l0y0d1G0c.2z0m3J0l3W0o3j0_3t1M4E1S4U1c4i1y4m2X.1H0b1U0F1d061r0127002X0C2x0m.4o2Y5O2X5p2e6B2v6K3C'],
    qipaoBack: [-687, 2847, '6N3D6j3K7F3D.0v2f0b2c0I2T052D001s.1D2O1M2Y1V2c1d2b1m2T1q2F1o241b1o1O1l1B1u0w2e.472J3t253g273Y2E3U2S3X2e3m2w3-2-4G2z4T2r4j2b.2v0o2a0G2K0520001m041b0B1K0c.2L122B0-22121_19201O2F1g2a1h2l1a2r1P2v0p.4l2a5Q2X5l2d6C2w6L3C.6L3D5Y355G364v3D4D3Y3w3c3a3c343R2W2_1v3D1O3B162z0w2f.011r0M1p0W1h0c1V0h0z0p0m100f1J0e.2w0o3F0m3V0q3l133t1P4H1W4T1f4i204k2Z'],
    qipaoSleeve: [-253, -268, '002S0P1_0-1g1B1E1U0u1m0i290b2e0A34003f00410B4D0R.5B1_4s1k4r1V4_1O5E1R5P1Z.792i7w40.271q2V1f2b1T2Z1M2L1H221J1q1R1X1n.611y611Y5y1I5p195a105F0v580g4y0W4Z0Q4E0T.621z6Q216q2B742Q792h.542L4o2J4G283b1o2E291R2A0Z2G.772i6Z2V5e2U572L.062Y002T.5B20562J.4D0U4C0g450r3e113G0-330q320l370e3Q0a.5C1_5l205_1z'],
    qipaoToe: [-266, -45, '4D0G4P0R4h0X4-0k550_581G.3P1W3I1Z331W2n1L.581I5J1Q5W1R.2X0r2b0y2m132n1J.2w002m052k0E.3Q143P1U.700l7H0l7V0d7e0h.6b0k6t0v6_0n.2K0R260V1_0c.000s0B0u0P0r.7W0y7L1E781O6x1S6c1O6P1E6C0v640T670I6J0B6f0F6v0V6_0l.4s1L4p1U4k1X3-1N.3c0O3j0G3m02.3c0O3V0P390G2y00.3c0O3n0l.571I4u1J.1_0c1q0h1c0y1b1A1i1L1-1U2l1L.3Q1W3y1N.4H0w41143-1M.3n0046034C0E'],
    qipaoShoe: [-80, -52, '2y0t3K0r3Q0i.020Y000m060_0O1G0v1I1P13.1Q131-142y1Q3P1Q3o1G3_13430o3_0R3t0G3g053P0036022x0A2p0N2x0s.2v0x2i0w2F0k1w0h1a0p1Q12']
  };
  // → polylines in photo pixels relative to the ring centre (or motif centre)
  function lines(key) {
    const [ox, oy, s] = SF_LINES[key];
    return s.split('.').map((p) => {
      const out = [];
      for (let i = 0; i < p.length; i += 4) out.push([(ox + B64.indexOf(p[i]) * 64 + B64.indexOf(p[i + 1])) / 10, (oy + B64.indexOf(p[i + 2]) * 64 + B64.indexOf(p[i + 3])) / 10]);
      return out;
    });
  }
  // embroidery: darker thread edge, gold thread, light twist
  function stitch(ctx, paths, map, w, { gold = '#b98643', edge = 'rgba(96,14,16,0.55)', light = '#deb571' } = {}) {
    const P = paths.map((p) => p.map(map));
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
    const run = (hex, lw, dash) => {
      ctx.strokeStyle = hex; ctx.lineWidth = lw; ctx.setLineDash(dash || []);
      P.forEach((p) => {
        ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
        for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]); ctx.stroke();
      });
    };
    if (edge) run(edge, w * 1.5);
    run(gold, w);
    if (light) run(light, w * 0.45, [w * 0.5, w * 0.9]);
    ctx.restore();
  }
  const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // scattered gold thread inside a motif
  function stipple(ctx, x, y, rx, ry, n, hex, size, seed = 7) {
    const rnd = seeded(seed); ctx.fillStyle = hex;
    for (let i = 0; i < n; i++) { const a = rnd() * PI * 2, d = Math.sqrt(rnd()); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, size * (0.5 + rnd()), 0, PI * 2); ctx.fill(); }
  }

  // ---------- body surface ----------
  // elliptical column (half width a(y), half depth b(y)) joined with the real torso, so the legs never poke out
  // n > 2 squares the ellipse, bb = own half depth for the back
  function columnSdf({ a, b, bb = b, n = 2, pad = 0.028, k = 0.03 }) {
    return (x, y, z) => {
      const A = a(y), B = z < ZC ? bb(y) : b(y);
      const col = (Math.pow(Math.pow(Math.abs(x / A), n) + Math.pow(Math.abs((z - ZC) / B), n), 1 / n) - 1) * Math.min(A, B);
      return smin(torsoSdf(x, y, z, false) - pad, col, k);
    };
  }
  // radius table around the vertical body axis: angle 0 = front, + = character's x+
  function surfaceOf(sdf, y0, y1, na = 144, ny = 40, zc = ZC) {
    const T = new Float32Array((na + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= na; i++) {
      const y = mix(y0, y1, j / ny), a = i / na * PI * 2, sx = Math.sin(a), cz = Math.cos(a);
      let lo = 0.02, hi = 0.9;
      for (let k = 0; k < 15; k++) { const m = (lo + hi) / 2; if (sdf(sx * m, y, zc + cz * m) < 0) lo = m; else hi = m; }
      T[j * (na + 1) + i] = (lo + hi) / 2;
    }
    const r = (a, y) => {
      const u = ((a / (PI * 2)) % 1 + 1) % 1 * na, v = clamp01((y - y0) / (y1 - y0)) * ny;
      const i = Math.min(na - 1, u | 0), j = Math.min(ny - 1, v | 0), f = u - i, g = v - j, o = j * (na + 1) + i;
      return (T[o] * (1 - f) + T[o + 1] * f) * (1 - g) + (T[o + na + 1] * (1 - f) + T[o + na + 2] * f) * g;
    };
    const p = (a, y, off = 0) => { const R = r(a, y) + off; return V3(Math.sin(a) * R, y, zc + Math.cos(a) * R); };
    const n = (a, y) => { const e = 0.02; return p(a + e, y).sub(p(a - e, y)).cross(p(a, y + e).sub(p(a, y - e))).normalize(); };
    // photo x at height y on the front (or back, x still the character's x) → angle
    const at = (x, y, back = false) => {
      const s = Math.sign(x) || 1, v = Math.abs(x); let lo = 0, hi = PI / 2;
      for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2, A = back ? PI - m : m; if (Math.sin(A) * r(A, y) < v) lo = m; else hi = m; }
      const m = (lo + hi) / 2; return s * (back ? PI - m : m);
    };
    return { r, p, n, at, zc };
  }
  // cloth material; double sided so hems never look hollow
  const clothMat = (map, rough = 0.6, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ map, color: 0xffffff, roughness: rough, metalness: 0, envMapIntensity: 0.3, side: THREE.DoubleSide }, extra));
  const metal = (hex = GOLD, rough = 0.34) => new THREE.MeshStandardMaterial({ color: srgbColor(hex), roughness: rough, metalness: 0.62, envMapIntensity: 0.85 });
  // canvas unrolled around the body: x = angle (−π…π, front in the middle), y = height
  function bodyTexture(y0, y1, px, paint) {
    const RAD = 0.36; // canvas aspect: metres of cloth per radian
    return wafukuTexture(px, Math.round(px * (y1 - y0) / (2 * PI * RAD)), (ctx, w, h) => {
      ctx.setTransform(w / (2 * PI), 0, 0, -h / (y1 - y0), w / 2, h + y0 * h / (y1 - y0));
      paint(ctx, { x0: -PI, x1: PI, y0, y1, kx: 1 / RAD });
    }, true);
  }
  function gridGeo(nu, nv, at, uvAt) {
    const pos = [], uv = [], idx = [], W = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const q = at(i / nu, j / nv); pos.push(q.x, q.y, q.z);
      const t = uvAt ? uvAt(i / nu, j / nv) : [i / nu, j / nv]; uv.push(t[0], t[1]);
      if (i && j) { const a = (j - 1) * W + i - 1; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
  // cloth between angles aL(y)…aR(y), rows y0(u)…y1(u); lift(a, y) = distance from the surface; edge = rounded hem depth
  function drape(S, { aL, aR, y0, y1, lift = 0.004, nu = 60, nv = 24, mat, ty0, ty1, hem = 0.012 }) {
    const f = (v) => (typeof v === 'function' ? v : () => v), L = f(aL), R = f(aR), Y0 = f(y0), Y1 = f(y1), LF = f(lift);
    const E = 3, rows = nv + E; // first rows roll the hem inward
    return mesh(gridGeo(nu, rows, (u, v) => {
      const j = Math.round(v * rows), b = Y0(u), t = Y1(u);
      const y = j < E ? b + hem * 0.5 * (1 - Math.sin(j / E * PI / 2)) : mix(b, t, (j - E) / nv);
      const a = mix(L(y, u), R(y, u), u), inn = j < E ? hem * Math.cos(j / E * PI / 2) : 0;
      return S.p(a, y, LF(a, y) - inn);
    }, (u, v) => {
      const j = Math.round(v * rows), y = mix(Y0(u), Y1(u), Math.max(0, j - E) / nv);
      return [mix(L(y, u), R(y, u), u) / (2 * PI) + 0.5, (y - ty0) / (ty1 - ty0)];
    }), mat);
  }
  // closed ring of cloth needs matching normals on its back seam
  function weldSeam(m, nu) {
    const N = m.geometry.attributes.normal, W = nu + 1, v = new THREE.Vector3();
    for (let j = 0; j * W < N.count; j++) { const a = j * W, b = a + nu; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
    return m;
  }
  const tube = (pts, r, mat, seg = 40, rad = 8, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V3(...p))), closed, 'centripetal'), seg, r, rad, closed), mat);
  const sphere = (r, mat, pos = [0, 0, 0], scale = [1, 1, 1], w = 16, h = 12) => { const m = mesh(new THREE.SphereGeometry(r, w, h), mat); m.position.set(...pos); m.scale.set(...scale); return m; };
  const lathe = (pts, mat, seg = 24) => mesh(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg), mat);
  // stand an object on the surface, z out along the normal
  function pinTo(o, S, a, y, off = 0) {
    const n = S.n(a, y); o.position.copy(S.p(a, y)).addScaledVector(n, off);
    const x = V3(0, 1, 0).cross(n).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n.clone().cross(x), n));
    return o;
  }
  // lathe around an arm axis with an unrolled canvas: u 0.5 = front, right half = outward (mirrored on the left arm)
  function armTube(prof, mat, seg = 40, zs = 0.92) {
    const y0 = prof[0][1], y1 = prof[prof.length - 1][1];
    const make = (sign) => {
      const geo = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), seg, PI), P = geo.attributes.position, U = geo.attributes.uv;
      for (let i = 0; i < P.count; i++) U.setXY(i, sign > 0 ? U.getX(i) : 1 - U.getX(i), (P.getY(i) - y0) / (y1 - y0));
      const m = mesh(geo, mat); m.scale.z = zs; return m;
    };
    return { L: make(-1), R: make(1), y0, y1 };
  }
  const armGroups = () => ({ L: new THREE.Group(), R: new THREE.Group() });
  // merge many small static meshes that share a material: one draw call instead of dozens (phones)
  function fuse(group) {
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), by = new Map(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), v = new THREE.Vector3();
    const list = []; group.traverse((o) => { if (o.isMesh && !o.userData.keep) list.push(o); });
    list.forEach((o) => { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); });
    by.forEach((ms, mat) => {
      if (ms.length < 2) return;
      const pos = [], nrm = [], uv = [], col = [], idx = [], hasC = ms.every((m) => m.geometry.attributes.color); let base = 0;
      ms.forEach((m) => {
        M.multiplyMatrices(inv, m.matrixWorld); NM.getNormalMatrix(M);
        const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, flip = M.determinant() < 0;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(v.x, v.y, v.z);
          v.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); nrm.push(v.x, v.y, v.z);
          uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); if (hasC) col.push(C.getX(i), C.getY(i), C.getZ(i));
        }
        const n = g.index ? g.index.count : P.count;
        for (let i = 0; i < n; i += 3) { const q = [0, 1, 2].map((k) => base + (g.index ? g.index.getX(i + k) : i + k)); if (flip) idx.push(q[0], q[2], q[1]); else idx.push(...q); }
        base += P.count; m.parent.remove(m); g.dispose();
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (hasC) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx); group.add(mesh(geo, mat));
    });
    return group;
  }
  // silk tassel: gold cap + ribbed skirt of threads; hangs from (0, 0, 0)
  function tassel(len, r, threadMat, capMat, { cap = 0.22 } = {}) {
    const g = new THREE.Group(), H = len * cap;
    g.add(lathe([[0.001, 0.004], [r * 0.42, 0.002], [r * 0.52, -H * 0.2], [r * 0.5, -H * 0.8], [r * 0.6, -H]], capMat, 16));
    const geo = new THREE.LatheGeometry([[r * 0.5, -H * 0.9], [r * 0.62, -H - (len - H) * 0.25], [r * 0.82, -len * 0.7], [r, -len + 0.003], [r * 0.8, -len], [0.001, -len + 0.002]].map((p) => new THREE.Vector2(...p)), 60);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 - 0.16 * (0.5 + 0.5 * Math.cos(a * 15)); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); }
    geo.computeVertexNormals(); g.add(mesh(geo, threadMat)); return g;
  }
  // knotted-cord frog button (pankou): ball + three loops on both sides along ±x
  function pankou(mat, s = 1) {
    const g = new THREE.Group(); g.add(sphere(0.021 * s, mat, [0, 0, 0.014 * s], [1, 1, 0.9]));
    [-1, 1].forEach((k) => [[-0.42, 0.058], [0, 0.070], [0.42, 0.058]].forEach(([a, l]) => {
      const c = Math.cos(a), q = Math.sin(a), P = (d, o) => V3(k * (0.012 + d * c - o * q) * s, (d * q + o * c) * s, 0.006 * s);
      g.add(tube([P(0, 0), P(l * 0.55, 0.0085), P(l * 0.92, 0.0095), P(l, 0), P(l * 0.92, -0.0095), P(l * 0.55, -0.0085)], 0.0042 * s, mat, 26, 6, true));
    }));
    return g;
  }
  // rounded super-ellipse slab, y 0 … h (soles, plinths)
  function slab(w, l, h, round = 2.6, bevel = 0.005) {
    const P = [[0, 0], [1 - bevel / w, 0], [1, bevel], [1, h - bevel], [1 - bevel / w, h], [0, h]];
    return gridGeo(56, 5, (u, v) => { const [k, y] = P[Math.round(v * 5)], a = -u * PI * 2, c = Math.cos(a), q = Math.sin(a); return V3(Math.sign(c) * Math.pow(Math.abs(c), 2 / round) * w * k, y, Math.sign(q) * Math.pow(Math.abs(q), 2 / round) * l * k); });
  }
  // round-toed shoe pair; half sizes w, l, instep height h, sole thickness s. Paint as in paintedSDF.
  function shoePair({ x = 0.178, w = 0.142, l = 0.205, z = 0.062, top = 0.13, slope = 0.12, sole = 0.028, soleHex, paint, rough = 0.45, px = 700, pad = 0.007, rim = null, toeH = 0.115, round = 2.6 }) {
    const g = new THREE.Group();
    const rimY = (Z) => top - slope * (Z - ZC) * 0.5;
    const whole = (X, y, Z) => {
      const ux = Math.abs(Math.abs(X) - x) / w, uz = Math.abs(Z - z) / l, uy = Math.max(0, y) / toeH;
      const e = Math.pow(Math.pow(ux, round) + Math.pow(uz, round) + Math.pow(uy, 2.4), 1 / round) - 1;
      return Math.max(smin(e * 0.10, torsoSdf(X, y, Z, false) - pad, 0.02), 0.022 - Math.abs(X));
    };
    const sdf = (X, y, Z) => Math.max(whole(X, y, Z), -y, y - rimY(Z));
    const up = paintedSDF(sdf, { min: [-0.36, -0.02, -0.19], max: [0.36, top + 0.05, 0.30] }, [84, 34, 58], paint, { zc: 0.09, px, rough, shade: () => 1 });
    up.userData.sdf = sdf; g.add(up);
    if (rim) [-1, 1].forEach((s) => { // rolled edge around the opening
      const pts = [];
      for (let i = 0; i < 36; i++) {
        const a = i / 36 * PI * 2; let lo = 0.03, hi = 0.3;
        for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2, Z = ZC + Math.cos(a) * m; if (whole(s * x + Math.sin(a) * m, rimY(Z), Z) < 0) lo = m; else hi = m; }
        const Z = ZC + Math.cos(a) * (lo - 0.004); pts.push(V3(s * x + Math.sin(a) * (lo - 0.004), rimY(Z) - 0.001, Z));
      }
      g.add(tube(pts, 0.0062, rim, 72, 8, true));
    });
    if (sole) {
      const geo = slab(w + 0.004, l + 0.004, sole, round);
      [-1, 1].forEach((s) => { const m = mesh(geo, accMat(soleHex, 0.6)); m.position.set(s * x, -sole + 0.006, z); g.add(m); });
    }
    return g;
  }
  const LIST = [];
  // filled motif traced from the photo (outer and inner contours together)
  function fillArt(ctx, paths, map, hex, { shade = null, edge = null, w = 0.002, thin = null } = {}) {
    ctx.beginPath();
    paths.forEach((p) => { p.forEach((q, i) => { const [x, y] = map(q); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); });
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = w * 2; ctx.lineJoin = 'round'; ctx.stroke(); }
    ctx.fillStyle = hex; ctx.fill('evenodd');
    if (shade) { ctx.save(); ctx.clip('evenodd'); shade(ctx); ctx.restore(); }
    if (thin) { ctx.strokeStyle = thin; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke(); } // cloth colour over the rim: traces come out fatter than the real thread
  }
  // piece of cloth seen from the front: xL(y)…xR(y) between y0(u) and y1(u), planar uv from `uvOf(x, y)`,
  // closed edges (the border turns inward by `thick`), lift(x, y) above the surface
  function frontPiece(S, { xL, xR, y0, y1, lift = 0, thick = 0.01, nu = 16, nv = 24, mat, uvOf, back = false, puff = null }) {
    const f = (v) => (typeof v === 'function' ? v : () => v), L = f(xL), R = f(xR), B = f(y0), T = f(y1), LF = f(lift);
    const q = (i, n) => clamp01((i - 1) / n);
    const at = (U, V) => {
      const i = Math.round(U * (nu + 2)), j = Math.round(V * (nv + 2)), u = q(i, nu), v = q(j, nv);
      const y = mix(B(u), T(u), v), x = mix(L(y), R(y), u), rim = i === 0 || j === 0 || i === nu + 2 || j === nv + 2;
      return { x, y, u, v, rim };
    };
    return mesh(gridGeo(nu + 2, nv + 2, (U, V) => {
      const p = at(U, V); return S.p(S.at(p.x, p.y, back), p.y, LF(p.x, p.y) + (puff ? puff(p.u, p.v) : 0) - (p.rim ? thick : 0));
    }, (U, V) => { const p = at(U, V); return uvOf ? uvOf(p.x, p.y) : [p.u, p.v]; }), mat);
  }
  // strip along a polyline of [centre, half width vector] pairs with cloth folds; both faces
  function ribbon(keys, mat, { nu = 14, nv = 60, fold = null, thick = 0 } = {}) {
    const c = new THREE.CatmullRomCurve3(keys.map((k) => V3(...k[0])), false, 'centripetal'), w = new THREE.CatmullRomCurve3(keys.map((k) => V3(...k[1])), false, 'centripetal');
    const n = new THREE.Vector3(), t = new THREE.Vector3();
    const P = (u, v) => {
      // the same curve parameter for centre and width: keys stay paired
      const p = c.getPoint(v), h = w.getPoint(v); t.copy(c.getTangent(v)); n.crossVectors(h, t).normalize();
      return p.addScaledVector(h, u * 2 - 1).addScaledVector(n, fold ? fold(u, v) : 0);
    };
    return mesh(gridGeo(nu, nv, P), mat);
  }
  // ---------- long fur: tufts of hair cards (one merged mesh, alpha tested, no transparent layers → cheap on phones) ----------
  // atlas of 4 tufts: root at v = 0, strands run together into points at v = 1
  function furMaterial(rough = 0.82) {
    const W = 2048, H = 512, N = 4, cw = W / N;
    const strands = [];
    for (let k = 0; k < N; k++) {
      const rnd = seeded(41 + k * 977), tips = [[0.48 + rnd() * 0.06, 0.985], [0.50, 0.97], [0.26 + rnd() * 0.10, 0.72 + rnd() * 0.08], [0.68 + rnd() * 0.08, 0.66 + rnd() * 0.12]];
      for (let i = 0; i < 620; i++) {
        const x0 = 0.04 + rnd() * 0.92, near = tips.reduce((b, t) => (Math.abs(t[0] - x0) + rnd() * 0.25 < Math.abs(b[0] - x0) + 0.1 ? t : b), tips[0]);
        const pull = 1 - Math.abs(x0 - near[0]) * 0.95; // outer strands end lower
        const wisp = rnd() < 0.34; // loose hairs leave the point
        strands.push([k, x0, near[0] + (rnd() - 0.5) * (wisp ? 0.30 : 0.05), Math.min(0.99, near[1] * (0.72 + 0.28 * pull) - rnd() * 0.10), (rnd() - 0.5) * 0.10, 0.80 + rnd() * 0.24 + 0.09 * Math.sin(x0 * 34 + k) + 0.06 * Math.sin(x0 * 71), wisp ? 1.4 + rnd() : 1.8 + rnd() * 2.2, x0]);
      }
    }
    const draw = (ctx, hexOf, bg) => {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.lineCap = 'round';
      strands.forEach(([k, a, b, top, bow, g0, w]) => {
        const X = (v) => (k + v) * cw, Y = (v) => H * (1 - v), f = (t) => { const s = t * t * (3 - 2 * t); return [X(Math.min(0.97, Math.max(0.03, mix(a, b, s) + bow * Math.sin(t * PI)))), Y(t * top)]; };
        const g = g0 * (0.70 + 0.36 * Math.pow(Math.sin(clamp01(a) * PI), 0.8)); // a lock is round: its flanks are darker
        ctx.fillStyle = hexOf(g); ctx.beginPath();
        const L = [], R = [];
        for (let i = 0; i <= 14; i++) { const t = i / 14, [x, y] = f(t), h = w * (1 - Math.pow(t, 2.6)) * 0.5 + 0.35; L.push([x - h, y]); R.unshift([x + h, y]); }
        L.concat(R).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.fill();
      });
    };
    const map = wafukuTexture(W, H, (ctx) => draw(ctx, (g) => { const c = Math.round(255 * Math.min(1, g)); return `rgb(${c},${c},${c})`; }, '#c4c4c4'));
    const alpha = wafukuTexture(W, H, (ctx) => { draw(ctx, () => '#fff', '#000'); ctx.fillStyle = '#fff'; ctx.fillRect(0, H * 0.76, W, H); });
    alpha.encoding = THREE.LinearEncoding;
    const m = new THREE.MeshStandardMaterial({ map, alphaMap: alpha, alphaTest: 0.30, alphaToCoverage: true, vertexColors: true, roughness: rough, metalness: 0, envMapIntensity: 0.34, side: THREE.DoubleSide });
    // both faces of a card are lit like the pelt below them (no flipped normals on the back)
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal = normal * faceDirection;', '')); };
    return m;
  }
  // tufts: { p, n, d, len, w, rise, curl, c0, c1 } (root point, surface normal, growth direction, colours root → tip)
  function furMesh(tufts, mat, { nu = 2, nv = 4 } = {}) {
    const W = nu + 1, per = W * (nv + 1), n = tufts.length, pos = new Float32Array(n * per * 3), nrm = new Float32Array(n * per * 3), uv = new Float32Array(n * per * 2), col = new Float32Array(n * per * 3), idx = [];
    const s = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), N = new THREE.Vector3(); let o = 0, base = 0;
    const cache = {}, C = (h) => cache[h] || (cache[h] = srgbColor(h));
    tufts.forEach((t, k) => {
      d.copy(t.d).addScaledVector(t.n, -t.d.dot(t.n)); if (d.lengthSq() < 1e-6) d.set(0, 1, 0).cross(t.n); d.normalize(); s.crossVectors(d, t.n).normalize();
      if (t.k !== undefined) k = t.k; // keeps a tuft's strands when a list is split over two meshes
      const a = C(t.c0), b = C(t.c1), v0 = k % 4, tone = t.tone || 1;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const v = j / nv, u = i / nu * 2 - 1, w = t.w * 0.5 * (0.78 + 0.5 * Math.sin(Math.min(1, v * 1.25) * PI));
        const up = t.rise * Math.pow(v, t.pow || 1.4) + t.w * (t.arch === undefined ? 0.30 : t.arch) * (1 - u * u) * Math.sin(Math.min(1, 0.25 + v * 0.75) * PI * 0.9);
        q.copy(t.p).addScaledVector(d, t.len * v).addScaledVector(s, u * w + (t.curl || 0) * v * v + (t.wave || 0) * Math.sin(v * PI * 1.7 + k)).addScaledVector(t.n, up - 0.006);
        if (t.sag) q.y -= t.sag * v * v;
        N.copy(t.n).addScaledVector(s, u * 0.7).addScaledVector(d, 0.35 * v).normalize();
        pos.set([q.x, q.y, q.z], o * 3); nrm.set([N.x, N.y, N.z], o * 3); uv.set([(v0 + 0.02 + 0.96 * i / nu) / 4, 0.01 + v * 0.98], o * 2);
        const g = Math.min(1, v * 1.35); col.set([mix(a.r, b.r, g) * tone, mix(a.g, b.g, g) * tone, mix(a.b, b.b, g) * tone], o * 3);
        if (i && j) { const e = base + (j - 1) * W + i - 1; idx.push(e, e + 1, e + W, e + 1, e + W + 1, e + W); }
        o++;
      }
      base += per;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    return mesh(g, mat);
  }
  // short dense pelt: all shells of a mesh baked into ONE geometry (one draw call). Hair is combed along `comb`,
  // colour(p) → [root, tip]. Strands = stretched 3D noise, cut per shell.
  function pelt(geo, { len = 0.035, comb = () => V3(0, -1, 0), layers = FUR_IS_MOBILE ? 6 : 9, colour, coord = null, freq = 330, stretch = 0.11, droop = 0.55, rough = 0.92 }) {
    const P = geo.attributes.position, N = geo.attributes.normal, nV = P.count, I = geo.index, nI = I ? I.count : nV, tot = nV * layers, pos = new Float32Array(tot * 3), nrm = new Float32Array(tot * 3), rest = new Float32Array(tot * 4), col = new Float32Array(tot * 3), idx = new Uint32Array(nI * layers), p = V3(), n = V3(), q = V3(), cache = {}, C = (h) => cache[h] || (cache[h] = srgbColor(h));
    for (let i = 0; i < nV; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); const c = comb(p, n), L = typeof len === 'function' ? len(p, n) : len, [a, b] = colour(p, n), A = C(a), B = C(b); c.addScaledVector(n, -c.dot(n)); const K = coord && coord(p, i);
      for (let k = 0; k < layers; k++) { const t = k / (layers - 1), o = k * nV + i; q.copy(p).addScaledVector(n, L * t).addScaledVector(c, L * droop * t * t * 1.4); pos.set([q.x, q.y, q.z], o * 3); nrm.set([n.x, n.y, n.z], o * 3); rest.set([...(K || [p.x, p.y, p.z]), t], o * 4); col.set([mix(A.r, B.r, t), mix(A.g, B.g, t), mix(A.b, B.b, t)], o * 3); }
    }
    for (let k = 0; k < layers; k++) for (let i = 0; i < nI; i++) idx[k * nI + i] = k * nV + (I ? I.getX(i) : i);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPelt', new THREE.BufferAttribute(rest, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, envMapIntensity: 0.3 });
    m.userData.pelt = [freq, stretch];
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uPelt = { value: new THREE.Vector2(freq, stretch) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPelt;\nvarying vec4 vPelt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPelt = aPelt;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vPelt;
uniform vec2 uPelt;
float pH(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float pN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(pH(i), pH(i + vec3(1,0,0)), f.x), mix(pH(i + vec3(0,1,0)), pH(i + vec3(1,1,0)), f.x), f.y), mix(mix(pH(i + vec3(0,0,1)), pH(i + vec3(1,0,1)), f.x), mix(pH(i + vec3(0,1,1)), pH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 q = vPelt.xyz * uPelt.x; q.y *= uPelt.y;
    vec3 c = vPelt.xyz * 34.0; c.y *= 0.42; c.x += sin(vPelt.y * 40.0) * 0.4;
    float fine = pN(q), clump = pN(c);
    if (smoothstep(0.10, 0.90, fine) * 0.55 + clump * 0.55 < vPelt.w * 0.95 - 0.02) discard;
    diffuseColor.rgb *= (0.84 + 0.22 * clump + 0.12 * fine); }`);
    };
    const o = mesh(g, m); o.castShadow = false; return o;
  }
  // Leaves out the triangles of a fur group that `drop(centre, yMin, yMax)` names, so fur does not poke through something worn over it.
  // The full index stays on the mesh: `key` picks a cut made earlier, '' brings all the fur back.
  function furCut(root, key, drop) {
    if (root.userData.furCut === key || (!key && root.userData.furCut === undefined)) return;
    root.userData.furCut = key;
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry.index) return;
      const cuts = o.userData.furCuts || (o.userData.furCuts = { '': o.geometry.index });
      if (!cuts[key]) {
        const I = cuts[''], P = o.geometry.attributes.position, out = [], c = V3();
        for (let i = 0; i < I.count; i += 3) {
          const a = I.getX(i), b = I.getX(i + 1), d = I.getX(i + 2), y0 = P.getY(a), y1 = P.getY(b), y2 = P.getY(d);
          c.set((P.getX(a) + P.getX(b) + P.getX(d)) / 3, (y0 + y1 + y2) / 3, (P.getZ(a) + P.getZ(b) + P.getZ(d)) / 3);
          if (!drop(c, Math.min(y0, y1, y2), Math.max(y0, y1, y2))) out.push(a, b, d);
        }
        cuts[key] = new THREE.BufferAttribute(new Uint32Array(out), 1);
      }
      o.geometry.setIndex(cuts[key]);
    });
  }
  // an animal hat that wraps the upper half of the ring is on (the straw hat only sits on top)
  const wrapHatOn = () => { const h = accEquipped.head && accessoryWins('head') && ACC_BY_ID[accEquipped.head]; return !!(h && h.hideEars); };
  const furCount = (n) => Math.round(n * (FUR_IS_MOBILE ? 0.7 : 1));
  // area weighted random points of a mesh geometry → [{ p, n }]
  function sprinkle(geo, count, seed = 5) {
    const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, m = (I ? I.count : P.count) / 3, acc = new Float32Array(m), rnd = seeded(seed);
    const id = (f, k) => (I ? I.getX(f * 3 + k) : f * 3 + k), a = V3(), b = V3(), c = V3(); let sum = 0;
    for (let f = 0; f < m; f++) { a.fromBufferAttribute(P, id(f, 0)); b.fromBufferAttribute(P, id(f, 1)).sub(a); c.fromBufferAttribute(P, id(f, 2)).sub(a); sum += b.cross(c).length(); acc[f] = sum; }
    const out = [];
    for (let i = 0; i < count; i++) {
      const t = (i + rnd()) / count * sum; let lo = 0, hi = m - 1; while (lo < hi) { const k = (lo + hi) >> 1; if (acc[k] < t) lo = k + 1; else hi = k; }
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const p = V3(), n = V3(); [1 - u - v, u, v].forEach((w, k) => { p.addScaledVector(a.fromBufferAttribute(P, id(lo, k)), w); n.addScaledVector(a.fromBufferAttribute(N, id(lo, k)), w); });
      out.push({ p, n: n.normalize(), r: rnd(), r2: rnd() });
    }
    return out;
  }
  // even random directions on a parametric patch: fn(u, v, rnd) for a jittered grid
  function jitter(nu, nv, seed, fn) { const r = seeded(seed), out = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const t = fn((i + (j % 2) * 0.5 + r() * 0.7) / nu, (j + r() * 0.7) / nv, r, i, j); if (t) out.push(t); } return out; }

  // ---------- general solids ----------
  // star-shaped solid of an SDF around `o` (radial bisection): paws, fists, shoes, lumpy heads
  function blob(sdf, o, mat, { nu = 40, nv = 26, max = 0.6, uvOf = null } = {}) {
    const d = new THREE.Vector3();
    const m = mesh(gridGeo(nu, nv, (u, v) => {
      const a = -u * PI * 2, b = v * PI; d.set(Math.sin(b) * Math.sin(a), -Math.cos(b), Math.sin(b) * Math.cos(a));
      let lo = 0, hi = max; for (let k = 0; k < 16; k++) { const t = (lo + hi) / 2; if (sdf(o[0] + d.x * t, o[1] + d.y * t, o[2] + d.z * t) < 0) lo = t; else hi = t; }
      return V3(o[0] + d.x * lo, o[1] + d.y * lo, o[2] + d.z * lo);
    }, uvOf), mat);
    // faces of the grid wind inwards with −u; flip to face out
    const I = m.geometry.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
    m.geometry.computeVertexNormals(); weldSeam(m, nu); return m;
  }
  // limb through [x, y, z, radius] keys with round ends
  function limb(keys, mat, { seg = 24, rad = 18, flat = 1, caps = true, lin = false } = {}) {
    const c = new THREE.CatmullRomCurve3(keys.map((k) => V3(k[0], k[1], k[2])), false, 'centripetal'), n = keys.length - 1;
    const R = (t) => { const i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i; return mix(keys[i][3], keys[i + 1][3], lin ? f : sm01(f)); };
    const up = V3(), T = V3(), A = V3(), B = V3(), C = caps ? 4 : 0, rows = seg + C * 2; let prev = null; const fr = [];
    for (let j = 0; j <= seg; j++) { c.getTangent(j / seg, T).normalize(); if (!prev) { up.set(0, 0, 1); if (Math.abs(T.z) > 0.9) up.set(1, 0, 0); prev = up.clone(); } A.copy(prev).addScaledVector(T, -prev.dot(T)).normalize(); prev = A.clone(); B.crossVectors(T, A); fr.push([c.getPoint(j / seg), A.clone(), B.clone(), T.clone(), R(j / seg)]); }
    const m = mesh(gridGeo(rad, rows, (u, v) => {
      const j = Math.round(v * rows), i = Math.min(seg, Math.max(0, j - C)), [p, a, b, t, r] = fr[i]; let k = 1, s = 0;
      if (j < C) { const w = (1 - j / C) * PI / 2; k = Math.max(0.001, Math.cos(w)); s = -Math.sin(w) * r; } else if (j > seg + C) { const w = (j - seg - C) / C * PI / 2; k = Math.max(0.001, Math.cos(w)); s = Math.sin(w) * r; }
      const q = u * PI * 2; return p.clone().addScaledVector(t, s).addScaledVector(a, Math.cos(q) * r * k * flat).addScaledVector(b, Math.sin(q) * r * k);
    }), mat);
    return weldSeam(m, rad);
  }
  const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
  const add = (g, ...o) => { o.forEach((q) => g.add(q)); return g; };
  // satin bow: two open loops, knot, swallow tails. Size 1 = loop reach 1 from the knot centre
  function satinBow(mat, { reach = 0.30, tail = 0.36, loopH = 0.105, knot = 0.05, drop = 0.19, depth = 0.05, open = 0.45 } = {}) {
    const g = new THREE.Group(), K = knot, loops = new THREE.Group(); loops.rotation.x = open; g.add(loops);
    [-1, 1].forEach((s) => {
      const L = (x, y, z, h, tz = 0) => [[s * x, y, z], [0, h, tz]];
      // front sheet out, round the end, back sheet home
      loops.add(ribbon([L(K * 0.5, 0, 0.016, K * 0.62), L(reach * 0.34, 0.012, depth * 0.62, loopH * 0.64), L(reach * 0.68, 0.034, depth * 1.0, loopH * 0.98), L(reach * 0.92, 0.036, depth * 0.72, loopH * 1.06), L(reach, 0.030, 0, loopH * 1.04),
        L(reach * 0.90, 0.020, -depth * 0.62, loopH * 0.98), L(reach * 0.55, 0.004, -depth * 0.60, loopH * 0.70), L(K * 0.4, 0, -0.012, K * 0.5)], mat, { nu: 16, nv: 60, fold: (u, v) => 0.011 * Math.sin(u * PI * 3.2 + 0.4) * Math.pow(Math.abs(Math.cos(v * PI)), 1.3) }));
      // tail with a V cut
      const P = (u, v) => {
        const len = v * (1 - 0.13 * (1 - Math.abs(u * 2 - 1))), x = K * 0.35 + (tail - K * 0.35) * len, y = -K * 0.35 - drop * Math.pow(len, 1.05), h = mix(K * 0.42, 0.058, sm01(len * 1.4));
        const nx = drop, ny = tail, l = Math.hypot(nx, ny), w = (u * 2 - 1) * h; // width runs across the tail
        return V3(s * (x + w * nx / l), y + w * ny / l, -0.004 + 0.016 * Math.sin(len * PI) + 0.006 * Math.sin(u * PI));
      };
      g.add(mesh(gridGeo(12, 22, P), mat));
    });
    g.add(blob((x, y, z) => { const r = Math.pow(Math.pow(Math.abs(x / (K * 0.62)), 3) + Math.pow(Math.abs(y / (K * 0.78)), 3) + Math.pow(Math.abs(z / (K * 0.6)), 3), 1 / 3) - 1; return r * K - 0.0022 * Math.cos(x / K * 14); }, [0, 0, 0.012], mat, { nu: 48, nv: 20, max: 0.12 }));
    return g;
  }
  // ---------- leather, plates, moving glitter ----------
  // soft grained leather / felt: flat colour with mottled light and dark clouds, small creases as bump
  function leather(hex, { dark = '#000000', light = '#ffffff', k = 0.16, rough = 0.52, bump = 0.006, grain = 900, seed = 3, extra = {} } = {}) {
    const rnd = seeded(seed), rgb = (h) => { const c = new THREE.Color(h); return `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`; };
    const map = wafukuTexture(512, 512, (ctx) => {
      ctx.fillStyle = hex; ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 150; i++) { const x = rnd() * 512, y = rnd() * 512, r = 24 + rnd() * 80, c = rgb(rnd() < 0.5 ? dark : light); [-512, 0, 512].forEach((o) => [-512, 0, 512].forEach((q) => { if (x + o < -r || x + o > 512 + r || y + q < -r || y + q > 512 + r) return; const g = ctx.createRadialGradient(x + o, y + q, 0, x + o, y + q, r); g.addColorStop(0, `rgba(${c},${k * (0.4 + rnd() * 0.6)})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x + o - r, y + q - r, r * 2, r * 2); })); }
    }, true);
    const bm = wafukuTexture(512, 512, (ctx) => {
      ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 512, 512); ctx.lineCap = 'round';
      for (let i = 0; i < grain; i++) { const x = rnd() * 512, y = rnd() * 512, a = rnd() * PI, l = 4 + rnd() * 12, b = (rnd() - 0.5) * 7; ctx.strokeStyle = rnd() < 0.55 ? 'rgba(70,70,70,0.22)' : 'rgba(190,190,190,0.22)'; ctx.lineWidth = 1.5 + rnd() * 3.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * l / 2 + b, y + Math.sin(a) * l / 2 + b, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
    }, true); bm.encoding = THREE.LinearEncoding;
    return new THREE.MeshStandardMaterial(Object.assign({ map, bumpMap: bm, bumpScale: bump, color: 0xffffff, roughness: rough, metalness: 0, envMapIntensity: 0.42, side: THREE.DoubleSide }, extra));
  }
  // flat piece cut from an outline, uv = outline bounds
  function plate(pts, mat, { depth = 0.01, bevel = 0.004, hole = null, curve = 1, smooth = false } = {}) {
    const s = new THREE.Shape(); if (smooth) { s.moveTo(...pts[0]); s.splineThru(pts.slice(1).concat([pts[0]]).map((p) => new THREE.Vector2(...p))); } else pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
    if (hole) { const h = new THREE.Path(); hole.forEach((p, i) => (i ? h.lineTo(...p) : h.moveTo(...p))); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 24 * curve });
    g.computeBoundingBox(); const b = g.boundingBox, P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, (P.getX(i) - b.min.x) / (b.max.x - b.min.x), (P.getY(i) - b.min.y) / (b.max.y - b.min.y));
    g.translate(0, 0, -depth / 2); return mesh(g, mat);
  }
  const roundRect = (w, h, r, n = 6) => { const o = []; [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([x, y, k]) => { for (let i = 0; i <= n; i++) { const a = (k + i / n) * PI / 2; o.push([x * (w - r) + Math.cos(a) * r, y * (h - r) + Math.sin(a) * r]); } }); return o; };
  // glitter: camera facing dots and four-pointed stars in one mesh. items [x, y, z, size, star 0/1, phase]
  function glitter(items, hex = '#fff2b8') {
    const n = items.length, ctr = [], cor = [], uv = [], idx = [];
    items.forEach(([x, y, z, s, star, ph], i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { ctr.push(x, y, z); cor.push(a * s, b * s, ph); uv.push((star ? 0.5 : 0) + (a + 1) / 4, (b + 1) / 2); }); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ctr, 3)); g.setAttribute('aCorner', new THREE.Float32BufferAttribute(cor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 12).fill(0.577), 3)); g.setIndex(idx);
    const map = wafukuTexture(256, 128, (c) => {
      let q = c.createRadialGradient(64, 64, 0, 64, 64, 62); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.28, 'rgba(255,252,232,0.95)'); q.addColorStop(0.5, 'rgba(255,236,170,0.30)'); q.addColorStop(1, 'rgba(255,230,150,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128);
      q = c.createRadialGradient(192, 64, 0, 192, 64, 40); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.2, 'rgba(255,250,225,0.8)'); q.addColorStop(1, 'rgba(255,236,170,0)'); c.fillStyle = q; c.fillRect(128, 0, 128, 128);
      c.fillStyle = 'rgba(255,252,236,0.95)'; [0, 1].forEach((k) => { c.beginPath(); const L = 62, w = 3.2; if (k) { c.moveTo(192 - L, 64); c.quadraticCurveTo(192, 64 - w, 192 + L, 64); c.quadraticCurveTo(192, 64 + w, 192 - L, 64); } else { c.moveTo(192, 64 - L); c.quadraticCurveTo(192 + w, 64, 192, 64 + L); c.quadraticCurveTo(192 - w, 64, 192, 64 - L); } c.fill(); });
    });
    const time = { value: 0 }, m = new THREE.MeshBasicMaterial({ map, color: srgbColor(hex), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }); // both sides: in a mirrored group (the fairy on the left) the dots were culled
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uGlit = time;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCorner;\nuniform float uGlit;').replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  mvPosition.xy += aCorner.xy * length(modelMatrix[0].xyz) * (0.72 + 0.28 * sin(uGlit * 2.6 + aCorner.z));
  gl_Position = projectionMatrix * mvPosition;`);
    };
    const o = mesh(g, m); o.castShadow = o.receiveShadow = false; o.frustumCulled = false; o.userData.time = time; o.userData.keep = true; return o;
  }
  // Hands keep Chibion's own mitten shape (user decision: hands modelled from the photos looked odd and went through the ring).
  // Same profile as createChubbyArm(), `off` thicker, for gloves and wraps.
  const MITT = [[0.001, -0.44], [0.062, -0.426], [0.112, -0.390], [0.136, -0.325], [0.138, -0.235], [0.124, -0.135]];
  const mittR = (y, off = 0) => { for (let i = 1; i < MITT.length; i++) if (y <= MITT[i][1]) return mix(MITT[i - 1][0], MITT[i][0], (y - MITT[i - 1][1]) / (MITT[i][1] - MITT[i - 1][1])) + off; return 0.124 + off; };
  function mitt(mat, off = 0.013, top = -0.235) {
    const c = new THREE.CatmullRomCurve3([[0.0005, -0.4395 - off], [0.050, -0.431 - off], [0.110 + off * 0.7, -0.394 - off * 0.7], [0.136 + off, -0.325], [0.138 + off, -0.255], [mittR(top, off), top]].map(([x, y]) => V3(x, y, 0)), false, 'centripetal');
    const m = lathe(c.getPoints(22).map((p) => [Math.max(0.0005, p.x), p.y]), mat, 40); m.scale.z = 0.92; return m;
  }
  // is this arm (about) in its costume pose? Bent sleeves are only shown then; greetings use the plain arm
  const armAt = (pivot, rest) => Math.abs(pivot.rotation.z - rest.z) + Math.abs(pivot.rotation.x - rest.x) < 0.30;
  // mesh in one of the character's own materials; those with vertex colours need a colour per vertex
  const skinOf = (o, hex = '#eed98f') => { const m = o.material; if (m.vertexColors && !o.geometry.attributes.color) { const n = o.geometry.attributes.position.count, k = srgbColor(hex), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); o.geometry.setAttribute('color', new THREE.BufferAttribute(a, 3)); } return o; };

  // ==================== 1. Qipao ====================
  LIST.push({
    id: 'ref_qipao', armMax: 1.55, name: '치파오', icon: '🏮', group: 'season', speech: '치파오 입었어요~ 복 많이 받으세요! 🏮',
    disposeOnUnequip: true, standLift: 0.028, arms: restArms({ z: -0.60, x: 0.04 }, { z: 0.60, x: 0.04 }),
    build(c) {
      const K = sheet({ r: 175, cy: 315, foot: 671, lift: 0.028 }), RED = '#8f2129', DEEP = '#7c0f1b';
      const HEM = K.y(627), SLIT = K.y(588), OPEN = 0.165;
      const sdf = columnSdf({ a: profile([[0.10, 0.352], [0.30, 0.366], [0.45, 0.362], [0.66, 0.338], [0.90, 0.318]]), b: profile([[0.10, 0.268], [0.45, 0.272], [0.72, 0.232], [0.92, 0.186]]) });
      const S = surfaceOf(sdf, HEM - 0.02, 0.94), gold = metal('#b98a45', 0.36), group = new THREE.Group(), trim = new THREE.Group();
      const F = ([dx, dy]) => { const y = K.dy(dy); return [S.at(K.x(dx), y), y]; };
      const Bk = ([dx, dy]) => { const y = K.dy(dy); return [S.at(-K.x(dx), y, true), y]; }; // seen from behind: photo right = character's left
      const T0 = HEM - 0.02, T1 = 0.94;
      const map = bodyTexture(T0, T1, 2800, (ctx, G) => {
        PT.fill(ctx, G, RED);
        const g = ctx.createLinearGradient(0, 0.95, 0, HEM); g.addColorStop(0, 'rgba(120,10,24,0.32)'); g.addColorStop(0.35, 'rgba(120,10,24,0)'); g.addColorStop(1, 'rgba(110,8,20,0.22)'); PT.fill(ctx, G, g);
        const gold1 = 'rgba(214,158,86,0.55)';
        [[42, 192, 20, 12, 260], [43, 218, 18, 9, 220], [44, 279, 11, 7, 240], [41, 286, 18, 13, 200], [52, 296, 12, 7, 120]].forEach(([x, y, rx, ry, n], i) => { const [a, yy] = F([x, y]); stipple(ctx, a, yy, K.x(rx) * 3, K.x(ry), n, gold1, 0.0016, 11 + i); });
        ctx.save(); ctx.scale(1, 1);
        const LW = 0.0074;
        // line width is in canvas x units (radians) → scale strokes by drawing in cloth metres
        const draw = (key, m) => { ctx.save(); ctx.scale(G.kx, 1); stitch(ctx, lines(key), (p) => { const q = m(p); return [q[0] / G.kx, q[1]]; }, LW); ctx.restore(); };
        draw('qipaoFront', F); draw('qipaoCloud', F); draw('qipaoBack', Bk);
        draw('qipaoBack', ([dx, dy]) => { const [a, y] = Bk([dx, dy]); return [-a, y]; });
        ctx.restore();
        // back seam and side seams
        ctx.fillStyle = 'rgba(70,4,12,0.5)'; [PI - 0.006, -PI, PI / 2 - 0.004, -PI / 2 - 0.004].forEach((a) => ctx.fillRect(a, a > 2 || a < -2 ? HEM : SLIT, 0.008, 1));
      });
      const mat = clothMat(map, 0.52, { envMapIntensity: 0.42 });
      const open = (y) => OPEN * clamp01((SLIT - y) / (SLIT - HEM));
      const panel = { y0: HEM, y1: 0.93, nu: 76, nv: 34, mat, ty0: T0, ty1: T1 };
      const front = drape(S, { ...panel, aL: (y) => -PI / 2 + open(y), aR: (y) => PI / 2 - open(y) });
      const back = drape(S, { ...panel, aL: (y) => PI / 2 + open(y), aR: (y) => 1.5 * PI - open(y) });
      front.name = 'qipao_front'; back.name = 'qipao_back'; group.add(front, back);
      // gold binding: hem and slit edges of both panels, one continuous tube each
      [0, PI].forEach((mid) => {
        const pts = [], q = PI / 2 - OPEN;
        for (let i = 0; i <= 5; i++) { const y = mix(SLIT, HEM + 0.018, i / 5); pts.push(S.p(mid - PI / 2 + open(y), y, 0.004)); }
        for (let i = 0; i <= 30; i++) pts.push(S.p(mid - q + 0.03 + (2 * q - 0.06) * i / 30, HEM + 0.004, 0.003));
        for (let i = 5; i >= 0; i--) { const y = mix(SLIT, HEM + 0.018, i / 5); pts.push(S.p(mid + PI / 2 - open(y), y, 0.004)); }
        trim.add(tube(pts, 0.0115, gold, 150, 8));
      });
      // asymmetric placket: from the collar under the ring down to the (viewer's left) flank
      const plk = [[20, 172], [8, 178], [-10, 187], [-26, 196], [-42, 206], [-58, 217], [-68, 225]].map((p) => { const [a, y] = F(p); return S.p(a, y, 0.003); });
      plk.push(S.p(-PI / 2 * 0.93, K.dy(231), 0.002), S.p(-PI / 2 * 1.02, K.dy(233), -0.004));
      trim.add(tube(plk, 0.0100, gold, 60, 8));
      const frog = (dx, dy, rot, s = 1) => { const [a, y] = F([dx, dy]), o = pankou(gold, s), h = new THREE.Group(); o.rotation.z = rot; h.add(o); pinTo(h, S, a, y, 0.006); trim.add(h); };
      frog(-1, 179, 0.02, 1.18); frog(-29.5, 190, -0.98, 1.12); frog(-42.5, 199, -0.95, 1.12);
      [-1, 1].forEach((s) => { const h = new THREE.Group(); h.add(pankou(gold, 1.22)); pinTo(h, S, s * PI / 2, SLIT + 0.012, 0.004); trim.add(h); });
      fuse(trim); trim.name = 'qipao_trim'; group.add(trim);
      group.userData.sdf = (x, y, z) => Math.max(sdf(x, y, z) - 0.004, HEM - y, y - 0.93);
      c.body(group);

      // jade ring charm on the third frog
      const jade = new THREE.MeshPhysicalMaterial({ color: srgbColor('#8fbfae'), roughness: 0.18, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: 0.7 });
      const cord = accMat('#c9302f', 0.55), thread = accMat('#cf3a34', 0.7, 0, { side: THREE.DoubleSide });
      const [ja, jy] = F([-41.5, 203]), charm = new THREE.Group(); charm.name = 'qipao_charm';
      charm.add(tube([[0, 0, 0.012], [0.004, -0.02, 0.020], [0, -0.048, 0.016]], 0.0032, cord, 12, 6), tube([[0, 0, 0.012], [-0.005, -0.02, 0.020], [0, -0.048, 0.016]], 0.0032, cord, 12, 6));
      charm.add(sphere(0.0135, cord, [0, -0.050, 0.018]), sphere(0.0085, cord, [0, -0.068, 0.018]));
      const J = -0.118; // centre of the ring
      const ring = lathe([[0.0145, -0.007], [0.017, -0.0095], [0.044, -0.0095], [0.0485, -0.006], [0.0495, 0], [0.0485, 0.006], [0.044, 0.0095], [0.017, 0.0095], [0.0145, 0.007], [0.0145, -0.007]], jade, 48);
      ring.rotation.x = PI / 2; ring.position.set(0, J, 0.016); charm.add(ring);
      charm.add(tube([[0, -0.070, 0.022], [0.006, -0.088, 0.030], [0.004, -0.106, 0.026], [0, -0.112, 0.014]], 0.0038, cord, 16, 6), tube([[0, -0.124, 0.014], [-0.005, -0.130, 0.027], [0.002, -0.150, 0.030], [0, -0.172, 0.020]], 0.0038, cord, 16, 6));
      charm.add(sphere(0.0105, cord, [0, -0.178, 0.018]));
      const ts = tassel(0.158, 0.029, thread, gold, { cap: 0.20 }); ts.position.set(0, -0.186, 0.018); charm.add(ts);
      pinTo(charm, S, ja, jy, 0.010); charm.rotation.z = 0; fuse(charm);
      const rest = charm.quaternion.clone(), swing = new THREE.Quaternion(), ax = V3(0, 0, 1);
      c.body(charm); c.onUpdate((t) => { charm.quaternion.copy(rest).multiply(swing.setFromAxisAngle(ax, Math.sin(t * 2) * 0.045)); });

      // cap sleeves
      const cuff = -0.135, prof = [[0.150, cuff], [0.156, cuff + 0.012], [0.153, cuff + 0.05], [0.142, -0.03], [0.124, 0.035], [0.090, 0.085], [0.04, 0.108], [0.001, 0.112]];
      const sleeveMap = wafukuTexture(1024, 268, (ctx, w, h) => {
        const y1 = 0.112, W = 0.94; ctx.setTransform(w / W, 0, 0, -h / (y1 - cuff), w / 2, h + cuff * h / (y1 - cuff));
        ctx.fillStyle = RED; ctx.fillRect(-1, -1, 2, 2); const g = ctx.createLinearGradient(0, 0.05, 0, cuff); g.addColorStop(0, 'rgba(100,8,20,0.4)'); g.addColorStop(1, 'rgba(100,8,20,0)'); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2);
        stitch(ctx, lines('qipaoSleeve'), ([x, y]) => [0.205 + (x - 1) / K.u * 1.02, -0.050 - (y + 12) / K.u * 0.98], 0.0066);
      });
      const sl = armTube(prof, clothMat(sleeveMap, 0.52, { envMapIntensity: 0.42 })), arms = armGroups();
      ['L', 'R'].forEach((k) => {
        const rim = mesh(new THREE.TorusGeometry(0.150, 0.0125, 10, 48), gold); rim.rotation.x = PI / 2; rim.position.y = cuff; rim.scale.y = 0.92;
        const lining = lathe([[0.132, cuff + 0.06], [0.142, cuff]], accMat(DEEP, 0.8, 0, { side: THREE.DoubleSide }), 40); lining.scale.z = 0.92;
        arms[k].add(sl[k], rim, lining);
      });
      c.sleeves(arms);

      // shoes: traced cloud on the toe, a scroll on each side
      const shoes = shoePair({ w: 0.143, l: 0.205, z: 0.070, top: 0.084, slope: 0.09, toeH: 0.092, sole: 0.030, soleHex: '#4a1f1b', rim: accMat('#8c1a24', 0.45), paint: (ctx, side, G) => {
        PT.fill(ctx, G, '#8d2028');
        if (side === 'front') [-1, 1].forEach((s) => {
          const X = s * 0.178, lobes = [[-0.036, -0.002, 0.021, 0.013], [0.036, -0.002, 0.021, 0.013], [-0.013, 0.014, 0.016, 0.012], [0.013, 0.014, 0.016, 0.012], [0, -0.010, 0.020, 0.012]];
          lobes.forEach(([x, y, rx, ry]) => { PT.ellipse(ctx, X + x, 0.050 + y, rx, ry, '#a8702c'); });
          lobes.forEach(([x, y, rx, ry], i) => { stipple(ctx, X + x, 0.050 + y, rx * 0.8, ry * 0.8, 40, '#e3bb74', 0.0017, 5 + i); ctx.strokeStyle = '#d9a960'; ctx.lineWidth = 0.0036; ctx.beginPath(); ctx.ellipse(X + x, 0.050 + y, rx, ry, 0, 0, PI * 2); ctx.stroke(); });
          stitch(ctx, lines('qipaoToe').filter((p) => Math.abs(p[0][0]) > 14.5), ([x, y]) => [X + s * (x + 0.4) / K.u, 0.048 - (y - 0.5) / K.u * 0.85], 0.0056);
        });
        if (side === 'side') stitch(ctx, lines('qipaoShoe'), ([x, y]) => [0.085 + (x - 2) / K.u * 1.25, 0.046 - y / K.u * 1.1], 0.0068);
        if (side === 'back') [-1, 1].forEach((s) => PT.line(ctx, [[s * 0.178, 0], [s * 0.178, 0.2]], 0.004, 'rgba(70,4,12,0.55)', 'butt'));
        PT.hem(ctx, 0.0, 0.004, 'rgba(60,6,10,0.6)');
      } });
      shoes.name = 'qipao_shoes'; c.body(shoes);

      // plum-blossom pin with a scrolled end and a tassel, on the (viewer's right) ear
      const pin = new THREE.Group(), en = new THREE.MeshPhysicalMaterial({ color: srgbColor('#a81622'), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6 }); pin.name = 'qipao_pin';
      const petal = (q) => { const s = new THREE.Shape(); s.moveTo(0, 0.008); s.bezierCurveTo(-q * 0.30, q * 0.16, -q * 0.66, q * 0.78, -q * 0.18, q * 0.98); s.quadraticCurveTo(-q * 0.05, q * 1.0, 0, q * 0.88); s.quadraticCurveTo(q * 0.05, q * 1.0, q * 0.16, q * 0.98); s.bezierCurveTo(q * 0.66, q * 0.78, q * 0.30, q * 0.16, 0, 0.008); return s; };
      const outer = new THREE.ExtrudeGeometry(petal(0.086), { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 12 });
      const inner = new THREE.ExtrudeGeometry(petal(0.080), { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 12 });
      for (let i = 0; i < 5; i++) {
        const g = new THREE.Group(), a = mesh(outer, gold), b = mesh(inner, en); b.position.set(0, 0.003, 0.0085); g.add(a, b); g.rotation.set(0.16, 0, 0); const h = new THREE.Group(); h.add(g); h.rotation.z = i / 5 * PI * 2 - 0.16; pin.add(h);
        const t = i / 5 * PI * 2 + 0.35, e = V3(Math.cos(t) * 0.030, Math.sin(t) * 0.030, 0.030);
        pin.add(accRod(V3(0, 0, 0.012), e, 0.0026, gold), sphere(0.0092, gold, e.toArray()));
      }
      pin.add(sphere(0.0165, gold, [0, 0, 0.020], [1, 1, 0.8]));
      const U = 1 / 8 / K.u * 1.0, at2 = (x, y, z = 0) => V3((x - 350) * U, -(y - 310) * U, z);
      pin.add(tube([at2(88, 188, -0.004), at2(200, 240, -0.004), at2(350, 312, -0.006)], 0.0068, gold, 12), sphere(0.0072, gold, at2(88, 188, -0.004).toArray()));
      const spiral = (pts) => pin.add(tube(pts.map(([x, y]) => at2(x, y, 0.004)), 0.0066, gold, 56));
      spiral([[430, 372], [480, 410], [530, 432], [575, 420], [590, 388], [565, 365], [535, 378], [532, 402], [552, 410]]);
      spiral([[430, 378], [490, 435], [545, 478], [600, 490], [648, 465], [662, 425], [635, 398], [602, 410], [598, 440], [624, 446]]);
      const drop = new THREE.Group(); drop.position.copy(at2(570, 470, 0.004));
      const hook = mesh(new THREE.TorusGeometry(0.0115, 0.0038, 8, 20), gold); hook.scale.y = 2.3; hook.position.y = -0.016; drop.add(hook);
      drop.add(sphere(0.0215, en, [0, -0.060, 0]), sphere(0.0125, gold, [0, -0.096, 0]), sphere(0.0205, gold, [0, -0.128, 0], [1, 0.8, 1]), sphere(0.0072, en, [0, -0.288, 0]));
      const skirt = lathe([[0.010, -0.140], [0.016, -0.170], [0.023, -0.235], [0.0285, -0.280], [0.022, -0.284], [0.001, -0.282]], new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.3, envMapIntensity: 0.6 }), 60);
      { const P = skirt.geometry.attributes.position, col = [], a = srgbColor('#d5a34c'), b = srgbColor('#c0202a');
        for (let i = 0; i < P.count; i++) { const an = Math.atan2(P.getZ(i), P.getX(i)), k = 1 - 0.17 * (0.5 - 0.5 * Math.cos(an * 10)), t = sm01((-0.165 - P.getY(i)) / 0.055), rib = Math.cos(an * 10) < -0.4 ? 0.35 : 0; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); const q = clamp01(t - rib * 0.5); col.push(mix(a.r, b.r, q), mix(a.g, b.g, q), mix(a.b, b.b, q)); }
        skirt.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); skirt.geometry.computeVertexNormals(); }
      drop.add(skirt); drop.userData.keep = true;
      fuse(drop); pin.remove(drop); fuse(pin); pin.add(drop);
      pin.position.set(K.x(88.8), 0.325, 0.350); pin.rotation.set(-0.06, 0.20, 0);
      c.head(pin, 'head'); c.onUpdate((t) => { drop.rotation.z = Math.sin(t * 2.2) * 0.06; });
    }
  });

  // ==================== 2. Hanfu ====================
  LIST.push({
    id: 'ref_hanfu', armMax: 1.28, name: '한푸', icon: '🪷', group: 'season', speech: '한푸를 입고 산책 나왔어요~ 🪷',
    disposeOnUnequip: true, standLift: 0.034, arms: restArms({ z: -1.20, x: 0.0 }, { z: 1.20, x: 0.0 }),
    build(c) {
      const K = sheet({ r: 165, cy: 301, foot: 689, lift: 0.034 }), U = K.u;
      const MINT = '#b9cfbe', MID = '#79a698', TEAL = '#4b7a74', DARK = '#416b69', RUST = '#8f3a2e', GOLDP = '#ad8a52', BEIGE = '#b8916e', SKIRT = '#83b3a2';
      // a1 = front close-up of the sheet (4.1667 px per sheet px, origin 125, 385), a3 = back close-up
      const X1 = (X) => (125 + X / 4.16667 - 303) / U, Y1 = (Y) => K.y(385 + Y / 4.16667);
      // The sheet draws the collar over the chip ring, up to the chin. On the real body everything must end below the ring
      // (its lowest point is y 0.79), so the front pieces are moved down: sheet height → body height, and back (user request)
      const WK = [[0.20, 0.20], [Y1(543), 0.555], [Y1(395), 0.655], [1.13, 0.790]], lerpK = (i, o) => (y) => { let k = 0; while (k < 2 && y > WK[k + 1][i]) k++; if (y < WK[0][i]) return y; const A = WK[k], B = WK[k + 1]; return A[o] + (y - A[i]) * (B[o] - A[o]) / (B[i] - A[i]); };
      const wr = lerpK(0, 1), un = lerpK(1, 0), W1 = (Y) => wr(Y1(Y));
      const sdf = columnSdf({ pad: 0.055, k: 0.05,
        n: 2.4,
        a: profile([[0.05, 0.570], [0.30, 0.520], [0.50, 0.455], [0.70, 0.408], [0.82, 0.415], [0.96, 0.375], [1.14, 0.340]]),
        // chest, collar and shoulders slope back into the ring from below; nothing may stand in front of or behind it
        b: profile([[0.05, 0.440], [0.18, 0.425], [0.30, 0.392], [0.44, 0.340], [0.57, 0.292], [0.68, 0.250], [0.79, 0.180], [0.92, 0.120]]),
        bb: profile([[0.05, 0.470], [0.18, 0.450], [0.30, 0.415], [0.44, 0.356], [0.57, 0.306], [0.68, 0.262], [0.79, 0.200], [0.92, 0.130]]) });
      const S = surfaceOf(sdf, 0.0, 1.16, 168, 56), body = new THREE.Group();
      const T0 = 0.25, T1 = 1.16, HEM = Y1(950);
      const inner = profile([[Y1(945), 0.335], [Y1(750), 0.288], [Y1(540), 0.256], [Y1(400), 0.232], [Y1(250), 0.206], [Y1(75), 0.180]]); // opening edge of the robe
      const outer = profile([[Y1(945), 0.388], [Y1(750), 0.340], [Y1(540), 0.312], [Y1(400), 0.303], [Y1(250), 0.270], [Y1(75), 0.236]]); // outer edge of the lapel band
      const gradient = (ctx, x0, w, stops, y0, y1) => { const g = ctx.createLinearGradient(0, y1, 0, y0); stops.forEach(([y, hex]) => g.addColorStop(clamp01((y1 - y) / (y1 - y0)), hex)); ctx.fillStyle = g; ctx.fillRect(x0, y0 - 1, w, y1 - y0 + 2); };
      const ROBE = [[1.16, '#bccdbb'], [0.86, '#aec5b3'], [0.68, '#8fb3a2'], [0.54, '#6d9a8d'], [0.41, '#4f837a'], [0.28, '#41736d']];
      const front = ([dx, dy]) => { const y = K.dy(dy); return [S.at(dx / U, y), y]; }, backp = ([dx, dy]) => { const y = K.dy(dy); return [S.at(-dx / U, y, true), y]; };
      const flipX = (m) => (p) => { const [a, y] = m(p); return [-a, y]; };
      // faint woven flowers on the light cloth (peony of the qipao trace, pale gold)
      const ghost = (ctx, x, y, s, kx = 1) => stitch(ctx, lines('qipaoFront').filter((p) => p[0][1] > 262 && p[0][0] > 22), ([px, py]) => [x + (px - 46) * s * kx, y - (py - 285) * s], 0.0028, { gold: 'rgba(214,200,150,0.42)', edge: null, light: null });

      // ---- outer robe ----
      const robeMap = bodyTexture(T0, T1, 2600, (ctx, G) => {
        gradient(ctx, -PI, 2 * PI, ROBE, T0, T1);
        const sx = G.kx;
        ctx.save(); ctx.scale(sx, 1);
        [[1.75, 0.62], [-1.75, 0.62], [2.2, 0.86], [-2.2, 0.86], [1.05, 0.66], [-1.05, 0.66], [0.92, 0.86], [-0.92, 0.86]].forEach(([a, y]) => ghost(ctx, a / sx, y, 0.0042));
        ctx.restore();
        const g = { edge: 'rgba(30,60,55,0.45)', w: 0.0014 };
        ['hfCrane', 'hfCloud'].forEach((k) => { const P = lines(k); fillArt(ctx, P, backp, k === 'hfCrane' ? '#cdb58d' : GOLDP, g); fillArt(ctx, P, flipX(backp), k === 'hfCrane' ? '#cdb58d' : GOLDP, g); });
        // crane feathers and legs
        [1, -1].forEach((s) => {
          const m = (X, Y) => { const [a, y] = backp([(1020 + X / 3.94366 - 1197), (390 + Y / 3.94366 - 299)]); return [s * a, y]; };
          ctx.strokeStyle = 'rgba(120,96,60,0.75)'; ctx.lineWidth = 0.004; ctx.lineCap = 'round';
          const L = (p) => { ctx.beginPath(); p.forEach(([X, Y], i) => { const q = m(X, Y); if (i) ctx.lineTo(...q); else ctx.moveTo(...q); }); ctx.stroke(); };
          for (let i = 0; i < 5; i++) { L([[406 + i * 5, 662 + i * 6], [428 + i * 3, 700]]); L([[495 - i * 8, 726 + i * 2], [462 - i * 5, 706]]); }
          ctx.strokeStyle = GOLDP; ctx.lineWidth = 0.005; L([[425, 728], [396, 760]]); L([[430, 730], [406, 762]]);
        });
        const C = lines('hfCorner'); const cf = ([dx, dy]) => front([dx * 0.90 - 4, dy]); fillArt(ctx, C, cf, GOLDP, g); fillArt(ctx, C, flipX(cf), GOLDP, g);
        ctx.fillStyle = 'rgba(40,80,72,0.45)'; [PI - 0.006, -PI].forEach((a) => ctx.fillRect(a, T0, 0.006, T1 - T0));
      });
      const silk = (map, rough = 0.55) => clothMat(map, rough, { envMapIntensity: 0.38, color: srgbColor('#ebdfe2') });
      const robeMat = silk(robeMap), side = 1.62;
      const fold = (a, y) => 0.010 * sm01((0.5 - y) / 0.25) * Math.cos(a * 11); // gentle drape near the hem
      const robeOpts = { y1: 0.92, nv: 40, mat: robeMat, ty0: T0, ty1: T1 };
      const slit = (y) => 0.05 * clamp01((0.42 - y) / 0.16);
      const back = drape(S, { ...robeOpts, y0: HEM + 0.028, y1: (u) => mix(0.90, 0.92, Math.sin(u * PI)), nu: 90, lift: fold, aL: (y) => side + slit(y) * 0.5, aR: (y) => 2 * PI - side - slit(y) * 0.5 });
      back.name = 'hanfu_robe_back'; body.add(back);
      [-1, 1].forEach((s) => {
        const e = (y) => S.at(s * inner(y), y), f = (y) => s * (side - slit(y) * 0.5);
        body.add(drape(S, { ...robeOpts, y0: HEM, nu: 46, lift: fold, aL: s > 0 ? e : f, aR: s > 0 ? f : e }));
      });

      // ---- front pieces share one canvas drawn in close-up pixels ----
      const FX = 0.42, F0 = 0.02, F1 = 1.20;
      const frontMap = wafukuTexture(1250, Math.round(1250 * (F1 - F0) / (2 * FX)), (ctx, w, h) => {
        const kx = w / (2 * FX), ky = h / (F1 - F0), y0 = Y1(0), dy = (Y1(1000) - y0) / 1000;
        ctx.setTransform(kx / 4.16667 / U, 0, 0, -ky * dy, kx * (X1(0) + FX), ky * (F1 - y0)); // close-up px → canvas
        const poly = (p, hex) => PT.poly(ctx, p, hex), px = ([dx, dy2]) => [(dx + 303 - 125) * 4.16667, (dy2 + 301 - 385) * 4.16667];
        const dust = (n, seed, hex) => { const r = seeded(seed); ctx.fillStyle = hex; return (x0, y0b, x1, y1b) => { for (let i = 0; i < n; i++) ctx.fillRect(x0 + r() * (x1 - x0), y0b + r() * (y1b - y0b), 1.6, 1.6); }; };
        ctx.fillStyle = '#c6d6c6'; ctx.fillRect(300, -100, 900, 520);
        poly([[640, -80], [840, -80], [860, 60], [742, 150], [630, 60]], '#e9cd72');               // neck
        poly([[596, -20], [632, 70], [735, 185], [700, 215], [560, 60]], '#f1ede4');               // white under-collar
        poly([[870, -20], [862, 66], [712, 178], [738, 210], [920, 70]], '#f6f3ec');
        ctx.strokeStyle = 'rgba(120,150,130,0.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(712, 178); ctx.lineTo(862, 66); ctx.stroke();
        // crossed rust collars with gold piping
        const under = [[575, -20], [598, 62], [628, 66], [738, 205], [670, 275], [585, 165], [560, 60]];
        poly(under, RUST); PT.line(ctx, [[600, 40], [628, 72], [735, 208]], 13, '#c49a5c', 'butt'); PT.line(ctx, [[575, 130], [590, 172], [672, 276]], 7, '#c49a5c', 'butt');
        const over = [[935, -30], [890, 62], [562, 378], [562, 402], [690, 402], [908, 140], [940, 60]];
        poly(over, RUST); PT.line(ctx, [[905, 30], [886, 66], [735, 215], [560, 372]], 15, '#c49a5c', 'butt'); PT.line(ctx, [[925, 118], [905, 145], [700, 392]], 8, '#c49a5c', 'butt');
        fillArt(ctx, lines('hfCollar'), px, '#d8b068', { thin: RUST, w: 3 });
        ctx.strokeStyle = 'rgba(110,145,128,0.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(905, 215); ctx.lineTo(740, 392); ctx.stroke(); ctx.beginPath(); ctx.moveTo(582, 215); ctx.lineTo(640, 285); ctx.stroke();
        // obi
        ctx.fillStyle = RUST; ctx.fillRect(400, 395, 690, 148); ctx.fillStyle = '#c49a5c'; ctx.fillRect(400, 395, 690, 15); ctx.fillRect(400, 527, 690, 16);
        ctx.fillStyle = 'rgba(60,16,10,0.35)'; ctx.fillRect(400, 410, 690, 3); ctx.fillRect(400, 524, 690, 3);
        fillArt(ctx, lines('hfObi'), px, '#cfa35c', { thin: RUST, w: 2.6 });
        // front panel with gold frame
        ctx.fillStyle = '#c4a068'; ctx.fillRect(560, 543, 360, 600);
        poly([[650, 543], [834, 543], [836, 700], [868, 1028], [742, 1086], [616, 1028], [648, 700]], DARK);
        const g = ctx.createLinearGradient(0, 545, 0, 1080); g.addColorStop(0, 'rgba(20,50,50,0.28)'); g.addColorStop(0.2, 'rgba(120,170,160,0.12)'); g.addColorStop(1, 'rgba(120,180,170,0.10)'); poly([[650, 543], [834, 543], [868, 1028], [742, 1086], [616, 1028]], g);
        dust(500, 3, 'rgba(244,222,170,0.5)')(600, 545, 660, 1090); dust(500, 5, 'rgba(244,222,170,0.5)')(830, 545, 890, 1090);
        fillArt(ctx, lines('hfPanel'), px, '#b8965e', { thin: '#4b7a74', w: 3.4, shade: () => dust(2600, 9, 'rgba(246,228,180,0.55)')(600, 580, 880, 1060) });
        lotus(ctx, 742, 1000, 1, 1);
      });
      // petal lines inside a traced lotus (close-up px, y down)
      function lotus(ctx, x, y, kx, ky) {
        ctx.strokeStyle = 'rgba(86,72,44,0.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        const q = (pts) => { ctx.beginPath(); ctx.moveTo(x + pts[0] * kx, y + pts[1] * ky); ctx.quadraticCurveTo(x + pts[2] * kx, y + pts[3] * ky, x + pts[4] * kx, y + pts[5] * ky); ctx.stroke(); };
        [-1, 1].forEach((s) => { q([s * 6, 16, s * 26, -8, s * 3, -34]); q([s * 12, 16, s * 38, -2, s * 30, -26]); q([s * 18, 18, s * 46, 10, s * 50, -8]); q([s * 4, 18, s * 30, 22, s * 60, 14]); });
      }
      const planar0 = (x, y) => [(x + FX) / (2 * FX), (y - F0) / (F1 - F0)], planar = (x, y) => planar0(x, un(y)), fm = silk(frontMap, 0.58);
      const FP = (o) => { const m = frontPiece(S, { uvOf: planar, mat: fm, ...o }); body.add(m); return m; };
      FP({ xL: (y) => -inner(y) - 0.03, xR: (y) => inner(y) + 0.03, y0: W1(420), y1: 0.92, lift: -0.014, nu: 24, nv: 26 });               // chest
      const band = (pts, w, off, tuck = 0) => { // collar strip through close-up points
        const cu = new THREE.CatmullRomCurve3(pts.map(([X, Y]) => V3(X1(X), Y1(Y), 0)), false, 'centripetal'), prof = [[-1, -0.012], [-1, 0.004], [-0.9, 0.009], [0, 0.011], [0.9, 0.009], [1, 0.004], [1, -0.012]];
        body.add(mesh(gridGeo(prof.length - 1, 36, (u, v) => {
          const [k, h] = prof[Math.round(u * (prof.length - 1))], p = cu.getPoint(v), t = cu.getTangent(v), x = p.x - t.y * k * w / 2, y = p.y + t.x * k * w / 2;
          return S.p(S.at(x, wr(y)), wr(y), off + h - tuck * sm01((v - 0.75) / 0.25));
        }, (u, v) => { const k = prof[Math.round(u * (prof.length - 1))][0], p = cu.getPoint(v), t = cu.getTangent(v); return planar0(p.x - t.y * k * w / 2, p.y + t.x * k * w / 2); }), fm));
      };
      band([[588, 40], [622, 135], [665, 195], [705, 245]], 0.096, -0.012); band([[925, 30], [872, 126], [800, 215], [640, 385]], 0.104, -0.004, 0.010);
      FP({ xL: (y) => -inner(y) - 0.035, xR: (y) => inner(y) + 0.035, y0: W1(543), y1: W1(395), lift: -0.002, thick: 0.02, nu: 26, nv: 8 }).name = 'hanfu_obi';
      // obi all the way round (the back shows between robe and scarf)
      const plain = accMat(RUST, 0.6, 0, { side: THREE.DoubleSide }), goldTrim = accMat('#b58a4e', 0.45, 0.25);
      body.add(drape(S, { aL: 2.0, aR: 2 * PI - 2.0, y0: W1(543), y1: W1(395), lift: (a) => 0.012 - 0.03 * sm01((Math.abs(a - PI) - 0.9) / 0.24), nu: 30, nv: 6, mat: plain, ty0: 0, ty1: 1 }));
      [W1(402), W1(536)].forEach((y) => { const p = []; for (let i = 0; i <= 20; i++) { const a = PI - 1.1 + i / 20 * 2.2; p.push(S.p(a, y, 0.013 - 0.03 * sm01((Math.abs(a - PI) - 0.9) / 0.2))); } body.add(tube(p, 0.007, goldTrim, 40, 6)); });
      const panel = FP({ xL: (y) => X1(mix(635, 598, clamp01((W1(545) - y) / (W1(545) - W1(1035))))), xR: (y) => X1(mix(848, 886, clamp01((W1(545) - y) / (W1(545) - W1(1035))))),
        y0: (u) => W1(1106 - 70 * Math.abs(u * 2 - 1)), y1: W1(540), lift: (x, y) => -0.020 + 0.018 * clamp01((0.545 - y) / 0.3), thick: 0.014, nu: 20, nv: 26 });
      panel.name = 'hanfu_panel';

      // ---- lapel bands: traced vine, continuing around the neck at the back ----
      const LM = wafukuTexture(256, 2048, (ctx, w, h) => {
        const y0 = HEM, y1 = 0.92; ctx.fillStyle = DARK; ctx.fillRect(0, 0, w, h);
        const m = (p) => { const y = K.dy(p[1]), x = -p[0] / U, i = inner(y), o = outer(y); return [clamp01((x - i) / (o - i)) * w, (y1 - y) / (y1 - y0) * h]; };
        fillArt(ctx, lines('hfLapel'), m, '#b8965e', { thin: DARK, w: 7 });
        ctx.fillStyle = 'rgba(16,44,42,0.35)'; ctx.fillRect(0, 0, 6, h); ctx.fillRect(w - 6, 0, 6, h);
      });
      const lm = silk(LM, 0.6);
      [-1, 1].forEach((s) => {
        const m = frontPiece(S, { xL: (y) => s * inner(y), xR: (y) => s * outer(y), y0: HEM - 0.004, y1: 0.92, lift: (x, y) => 0.011 + fold(S.at(x, y), y), thick: 0.016, nu: 6, nv: 52, mat: lm, uvOf: null });
        if (s < 0) { const idx = m.geometry.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } m.geometry.computeVertexNormals(); }
        m.name = 'hanfu_lapel'; body.add(m);
      });
      const neckMap = wafukuTexture(1024, 96, (ctx, w, h) => { // the same vine laid sideways
        ctx.fillStyle = DARK; ctx.fillRect(0, 0, w, h);
        const m = (p) => { const y = K.dy(p[1]), x = -p[0] / U, i = inner(y), o = outer(y); return [((1.12 - y) / 0.62) * w, clamp01((x - i) / (o - i)) * h]; };
        fillArt(ctx, lines('hfLapel').filter((p) => K.dy(p[0][1]) > 0.5), m, '#b8965e', { thin: DARK, w: 6 });
      });
      { const o = { aL: 1.95, aR: 2 * PI - 1.95, y0: (u) => mix(0.880, 0.728, Math.pow(Math.sin(u * PI), 0.55)), y1: (u) => mix(0.945, 0.786, Math.pow(Math.sin(u * PI), 0.55)), lift: 0.012, nu: 40, nv: 5, mat: silk(neckMap, 0.6), ty0: 0, ty1: 1 }, m = drape(S, o), V = m.geometry.attributes.uv, W = 41;
        for (let i = 0; i < V.count; i++) V.setXY(i, (i % W) / 40, clamp01((Math.floor(i / W) - 3) / 5)); body.add(m); }

      // ---- skirts: mint pleats below, dark tier with lotus band above it ----
      const L0 = 0.135, L1 = 0.56;
      const tierMap = bodyTexture(L0, L1, 2600, (ctx, G) => {
        gradient(ctx, -PI, 2 * PI, [[0.56, '#4c857c'], [0.3, DARK], [0.15, '#42716e']], L0, L1);
        const e = { edge: 'rgba(18,46,44,0.5)', w: 0.0014 }, B = lines('hfBandB'), F = lines('hfBandF');
        fillArt(ctx, B, backp, GOLDP, e); fillArt(ctx, B.filter((p) => p[0][0] < -40), flipX(backp), GOLDP, e);
        fillArt(ctx, F, front, GOLDP, e); fillArt(ctx, F, flipX(front), GOLDP, e);
        // flanks: the inner back motif repeated at the side view's spacing
        const u = B.filter((p) => p[0][0] > -46 && p[0][0] < 0.5 && Math.min(...p.map((q) => q[0])) > -48);
        const c0 = backp([-21, 333])[0]; // centre of that lotus
        [1.36, 1.83].forEach((a) => [1, -1].forEach((s) => fillArt(ctx, u, (p) => [s * a + (backp(p)[0] - c0) * 0.85, backp(p)[1]], GOLDP, e)));
        const lot = (a, y) => { ctx.save(); ctx.translate(a, y); ctx.scale(0.00325, -0.00118); lotus(ctx, 0, 0, 1, 1); ctx.restore(); };
        [1.36, 1.83, -1.36, -1.83].forEach((a) => lot(a, backp([-21, 333])[1]));
        [-21, 21].forEach((x) => { const q = backp([x, 333]); lot(q[0], q[1]); }); [[-75.6, 331], [75.6, 331]].forEach((p) => { const q = backp(p); lot(q[0], q[1]); });
        [1, -1].forEach((s) => { const q = front([-79, 326.5]); lot(s * q[0], q[1]); });
      });
      const pleat = (n, amp, y0) => (a, y) => amp * sm01((y0 - y) / 0.3) * Math.sin(a * n + 0.6 * Math.sin(a * 3));
      const openT = Math.abs(S.at(X1(470), 0.18)), p2 = pleat(9, 0.012, 0.5);
      body.add(drape(S, { aL: -openT, aR: openT - 2 * PI, y0: 0.148, y1: 0.56, nu: 150, nv: 18, lift: (a, y) => -0.022 + p2(a, y), mat: silk(tierMap, 0.6), ty0: L0, ty1: L1 }));
      const skirtMap = bodyTexture(0.02, 0.72, 1400, (ctx) => {
        gradient(ctx, -PI, 2 * PI, [[0.72, '#47827a'], [0.45, '#5f988c'], [0.18, SKIRT], [0.04, '#93c0ae']], 0.02, 0.72);
        const r = seeded(4); for (let i = 0; i < 46; i++) { const a = -PI + r() * 2 * PI; ctx.fillStyle = `rgba(30,80,72,${0.05 + r() * 0.08})`; ctx.fillRect(a, 0, 0.02 + r() * 0.03, 0.72); }
      });
      const p1 = pleat(17, 0.016, 0.62);
      body.add(drape(S, { aL: -PI, aR: PI, y0: 0.088, y1: 0.71, nu: 220, nv: 22, lift: (a, y) => -0.050 + p1(a, y), mat: silk(skirtMap, 0.6), ty0: 0.02, ty1: 0.72 }));

      // ---- sash, jade buckle, bow, pendant ----
      const sashMat = accMat(BEIGE, 0.72, 0, { side: THREE.DoubleSide }), jadeTex = wafukuTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#8fbd9b'; ctx.fillRect(0, 0, w, h); const r = seeded(21); ctx.lineCap = 'round';
        for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, R = 8 + r() * 14; ctx.strokeStyle = i % 2 ? 'rgba(84,130,102,0.6)' : 'rgba(168,206,178,0.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, R, a, a + 3.6); ctx.stroke(); }
      });
      const jade = new THREE.MeshPhysicalMaterial({ color: srgbColor('#8dc0a4'), roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.6 });
      const carved = new THREE.MeshStandardMaterial({ map: jadeTex, bumpMap: jadeTex, bumpScale: 0.004, roughness: 0.42, envMapIntensity: 0.5 });
      body.add(frontPiece(S, { xL: (y) => -inner(y) - 0.03, xR: (y) => inner(y) + 0.03, y0: W1(492), y1: W1(441), lift: (x, y) => 0.000 + 0.0022 * Math.sin((y - W1(492)) * 330), thick: 0.012, nu: 26, nv: 14, mat: sashMat }));
      const buckle = mesh(new THREE.SphereGeometry(1, 32, 20), carved); { const h = new THREE.Group(); buckle.scale.set(0.066, 0.0445, 0.017); h.scale.setScalar(0.88); h.add(buckle); const r = mesh(new THREE.TorusGeometry(0.0615, 0.0052, 8, 48), jade); r.scale.y = 0.68; r.position.z = 0.004; h.add(r); pinTo(h, S, 0, W1(470), 0.006); body.add(h); }
      const knotY = W1(468), kx = X1(606);
      const strip = (pts, w0, w1, lift, puff) => { // pts: close-up centre line, top → bottom
        const cu = new THREE.CatmullRomCurve3(pts.map(([X, Y]) => V3(X1(X), W1(Y), 0)), false, 'centripetal');
        return mesh(gridGeo(8, 30, (u, v) => { const p = cu.getPoint(v), k = u * 2 - 1, w = mix(w0, w1, sm01(v * 1.6)), x = p.x + k * w / 2, y = p.y + (v > 0.98 ? k * -0.012 : 0); return S.p(S.at(x, y), y, lift(v) + 0.005 * (1 - k * k) + (puff ? puff(v) : 0)); }), sashMat);
      };
      const drop = new THREE.Group(); drop.name = 'hanfu_bow';
      drop.add(strip([[612, 470], [600, 640], [578, 800], [545, 975]], 0.030, 0.066, (v) => mix(0.004, 0.024, sm01(v * 3)) - 0.012 * sm01((v - 0.6) / 0.4)));
      drop.add(strip([[606, 470], [588, 560], [574, 664]], 0.030, 0.072, () => 0.012, (v) => 0.034 * Math.sin(Math.min(1, v * 1.02) * PI) ** 0.8));
      drop.add(strip([[612, 470], [606, 560], [590, 662]], 0.026, 0.060, () => 0.008));
      const knot = sphere(0.0235, sashMat, [0, 0, 0], [0.78, 1.15, 0.7]); pinTo(knot, S, S.at(kx, knotY), knotY, 0.010); drop.add(knot); body.add(drop);
      const pend = new THREE.Group(), pcord = accMat('#b0735a', 0.7), pthread = accMat('#c08a6e', 0.75, 0, { side: THREE.DoubleSide }); pend.name = 'hanfu_pendant';
      const PY = (Y) => (Y1(Y) - Y1(455));
      [-1, 0, 1].forEach((k) => pend.add(tube([[k * 0.004, 0.004, 0], [k * 0.006, PY(500), 0.018], [0.004, PY(565), 0.020]], 0.0034, pcord, 14, 6)));
      pend.add(sphere(0.0245, jade, [0.006, PY(583), 0.022]), tube([[0.006, PY(605), 0.022], [0.018, PY(618), 0.024], [0.016, PY(642), 0.034], [0.018, PY(658), 0.022]], 0.0042, pcord, 14, 6));
      { const sh = new THREE.Shape(), n = 40, R = (a) => 0.070 * (1 + 0.05 * Math.cos(a * 4 + PI)); for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, p = [Math.cos(a) * R(a) * 0.93, Math.sin(a) * R(a) * 1.04]; if (i) sh.lineTo(...p); else sh.moveTo(...p); }
        const ho = new THREE.Path(); ho.moveTo(-0.018, -0.018); ho.lineTo(-0.018, 0.018); ho.lineTo(0.018, 0.018); ho.lineTo(0.018, -0.018); ho.lineTo(-0.018, -0.018); sh.holes.push(ho);
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 3, curveSegments: 6 }), V = geo.attributes.uv, P = geo.attributes.position;
        for (let i = 0; i < V.count; i++) V.setXY(i, P.getX(i) * 5 + 0.5, P.getY(i) * 5 + 0.5);
        const m = mesh(geo, carved); m.position.set(0.016, PY(690), 0.014); pend.add(m); }
      pend.add(tube([[0.018, PY(738), 0.020], [0.024, PY(752), 0.026], [0.024, PY(768), 0.020]], 0.0042, pcord, 12, 6), sphere(0.020, jade, [0.024, PY(780), 0.020]), sphere(0.018, accMat('#c58d72', 0.4), [0.025, PY(811), 0.020]));
      const pt = tassel(0.186, 0.031, pthread, pcord, { cap: 0.10 }); pt.position.set(0.026, PY(822), 0.020); pend.add(pt);
      fuse(pend); { const a = S.at(X1(884), W1(455)); pend.position.copy(S.p(a, W1(455), 0.004)); pend.rotation.x = -0.20; pend.scale.setScalar(0.80); }
      body.add(pend); c.onUpdate((t) => { pend.rotation.z = Math.sin(t * 1.9) * 0.035; });
      body.userData.sdf = (x, y, z) => Math.max(sdf(x, y, z), 0.05 - y, y - 1.0);
      body.name = 'hanfu_body'; c.body(body);

      // ---- wide sleeves, built in the resting pose and hung on the arm ----
      const rest = (s) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, s * 1.20)).invert(), PIV = (s) => V3(s * 0.30, 0.78, 0.048);
      // section t: 0 shoulder … 1 cuff; th: 0 top, π bottom
      const topP = (t) => [mix(0.20, 0.685, t), mix(0.985, 0.845, Math.pow(t, 1.25))], botP = (t) => [mix(0.25, 0.560, Math.pow(t, 0.9)), mix(0.44, 0.380, t) + 0.02 * Math.sin(t * PI)];
      const sec = (s) => (t, th, off = 0) => {
        const [tx, ty] = topP(t), [bx, by] = botP(t), k = (1 - Math.cos(th)) / 2, w = mix(0.13, 0.165, sm01(t)) + off, z = Math.sin(th) * w * (1 - 0.22 * k + 0.16 * Math.sin(k * PI));
        const l = Math.hypot(tx - bx, ty - by), kk = k * (1 + 2 * off / l) - off / l;
        return V3(s * mix(tx, bx, kk), mix(ty, by, kk), 0.035 + z);
      };
      const sleeveMap = wafukuTexture(1024, 700, (ctx, w, h) => { // u = around (top at 0/1, front at 0.25), v = along the arm
        for (let i = 0; i < w; i += 4) { const k = (1 - Math.cos(i / w * 2 * PI)) / 2; const g = srgbColor(k < 0.45 ? MINT : k < 0.75 ? '#8fb7a7' : TEAL), a = srgbColor(MINT), b = srgbColor('#86b1a1'), d = srgbColor('#4d877d'); const q = k < 0.5 ? a.clone().lerp(b, sm01(k / 0.5)) : b.clone().lerp(d, sm01((k - 0.5) / 0.5)); g.copy(q).convertLinearToSRGB(); ctx.fillStyle = `#${g.getHexString()}`; ctx.fillRect(i, 0, 5, h); }
        [[0.26, 0.62], [0.74, 0.62], [0.30, 0.25], [0.70, 0.25]].forEach(([u, v]) => ghost(ctx, u * w, v * h, 3.2, u > 0.5 ? -1 : 1));
        ctx.lineWidth = 1;
      });
      const cuffMap = wafukuTexture(1600, 150, (ctx, w, h) => {
        ctx.fillStyle = DARK; ctx.fillRect(0, 0, w, h);
        const A = [(-1197 + 1020 + 118 / 3.94366), (-299 + 390 + 335 / 3.94366)], B = [(-1197 + 1020 + 240 / 3.94366), (-299 + 390 + 750 / 3.94366)], L = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
        const bow = (t) => 5 * Math.sin(t * PI) * 0.55; // the photo's cuff edge is slightly curved
        const m = (o, flip) => ([x, y]) => { const px = x - A[0], py = y - A[1], t = (px * d[0] + py * d[1]) / L, e = px * -d[1] + py * d[0]; const u = 0.03 + t * 0.46; return [(flip ? 1 - u : u) * w, h * (0.5 - (e + bow(t) * 0.4) / 13)]; };
        [false, true].forEach((f) => fillArt(ctx, lines('hfCuff'), m(0, f), '#b8965e', { thin: DARK, w: 4 }));
        ctx.fillStyle = '#335a58'; ctx.fillRect(0, 0, w, 7); ctx.fillRect(0, h - 7, w, 7);
      });
      const white = accMat('#f0ede6', 0.75, 0, { side: THREE.DoubleSide }), smat = silk(sleeveMap), cmat = silk(cuffMap, 0.6), arms = armGroups();
      const gauze = new THREE.MeshStandardMaterial({ color: srgbColor('#cfa28b'), roughness: 0.38, metalness: 0, transparent: true, opacity: 0.88, side: THREE.DoubleSide, envMapIntensity: 0.55 });
      const gauzeEdge = accMat('#c4937b', 0.55);
      const foldF = (amp) => (u, v) => amp * (Math.sin(u * PI * 5 + v * 5) + 0.5 * Math.sin(u * PI * 9 - v * 7));
      const edges = (g, keys) => [-1, 1].forEach((s) => g.add(tube(keys.map(([p, h]) => V3(p[0] + s * h[0], p[1] + s * h[1], p[2] + s * h[2])), 0.0038, gauzeEdge, 80, 5)));
      const joints = {};
      ['L', 'R'].forEach((k) => {
        const s = k === 'L' ? -1 : 1, P = sec(s), g = new THREE.Group(), flip = (u) => (s > 0 ? u : 1 - u) * 2 * PI;
        const uv = (u, v) => [s > 0 ? u : 1 - u, v];
        g.add(mesh(gridGeo(56, 18, (u, v) => { const f = 0.010 * Math.sin(v * 9 + flip(u) * 2) * Math.sin(v * PI); return P(v * 0.90, flip(u), f); }, uv), smat));
        const row = [[0.86, 0.000], [0.86, 0.009], [0.875, 0.012], [1.0, 0.013], [1.012, 0.008], [1.012, -0.010]];
        g.add(mesh(gridGeo(64, 5, (u, v) => { const [t, o] = row[Math.round(v * 5)]; return P(t, flip(u), o); }, (u, v) => [u, clamp01((row[Math.round(v * 5)][0] - 0.87) / 0.13)]), cmat));
        const wr = [[0.60, -0.030], [0.9, -0.020], [1.045, -0.010], [1.052, -0.014], [1.045, -0.022], [0.7, -0.045], [0.30, -0.060]];
        g.add(mesh(gridGeo(48, 6, (u, v) => { const [t, o] = wr[Math.round(v * 6)]; return P(t, flip(u), o); }), white));
        // scarf over the sleeve, falling in front (close-up points; z from the sleeve surface)
        const A = (X, Y, z) => [s * -X1(X), Y1(Y), z];
        const over = (th, o = 0.016) => { const a = P(0.44, th, o), b = P(0.80, th, o), m = a.clone().add(b).multiplyScalar(0.5), h = b.sub(a).multiplyScalar(0.5); return [m.toArray(), h.toArray()]; };
        const keys = [over(-0.80), over(-0.40), over(0.05), over(0.55), over(1.0, 0.020), over(1.45, 0.024),
          [A(312, 590, 0.258), [s * 0.070, -0.010, -0.040]], [A(296, 700, 0.250), [s * 0.066, -0.022, -0.056]],
          [A(256, 810, 0.232), [s * 0.070, -0.032, -0.064]], [A(205, 920, 0.210), [s * 0.080, -0.036, -0.074]], [A(160, 1055, 0.185), [s * 0.090, -0.050, -0.088]]];
        joints[k] = keys[0];
        // both hands together (camera, gift box) swing the hanging end in front of what they hold: there it ends just past the sleeve
        [['long', keys], ['short', [...keys.slice(0, 6), over(1.75, 0.030), over(2.0, 0.034)]]].forEach(([name, q]) => { const d = new THREE.Group(); d.name = `hanfu_drape_${name}`; d.visible = name === 'long'; d.add(ribbon(q, gauze, { nu: 22, nv: 70, fold: foldF(0.0075) })); edges(d, q); g.add(d); });
        const h = new THREE.Group(); h.add(g); g.position.copy(PIV(s)).negate(); h.quaternion.copy(rest(s)); arms[k].add(h);
        g.name = `hanfu_sleeve_${k}`;
      });
      c.sleeves(arms);
      // back of the scarf: hangs in a curve between the arms, in front of the tail
      const bz = (y) => ZC - S.r(PI, y) - 0.022;
      const bk = [joints.L, ...[[-0.34, 0.760, 0.088], [-0.18, 0.650, 0.084], [0, 0.612, 0.082], [0.18, 0.650, 0.084], [0.34, 0.760, 0.088]].map(([x, y, h]) => [[x, y, Math.min(bz(y), bz(y - 0.07)) - 0.004 + 0.02 * sm01((Math.abs(x) - 0.2) / 0.14)], [x * 0.14, -h, -0.012]]), joints.R];
      const scarf = new THREE.Group(); scarf.name = 'hanfu_scarf'; scarf.add(ribbon(bk, gauze, { nu: 22, nv: 70, fold: foldF(0.0075) })); edges(scarf, bk); c.body(scarf);

      // ---- shoes: tan cloth, white sole and toe ----
      c.body(shoePair({ w: 0.140, l: 0.215, z: 0.105, top: 0.075, slope: 0.04, toeH: 0.092, sole: 0.036, soleHex: '#cdc5b7', round: 3.0, paint: (ctx, side, G) => {
        PT.fill(ctx, G, '#987459');
        if (side === 'front') [-1, 1].forEach((s) => { const X = s * 0.178; PT.poly(ctx, [[X - 0.15, -0.02], [X - 0.15, 0.02], [X - 0.05, 0.052], [X + 0.05, 0.052], [X + 0.15, 0.02], [X + 0.15, -0.02]], '#ab9f8d'); PT.curve(ctx, [[X - 0.15, 0.026], [X - 0.05, 0.058], [X + 0.05, 0.058], [X + 0.15, 0.026]], 0.006, '#4d8a80');
          stitch(ctx, lines('qipaoCloud'), ([x, y]) => [X + (x + 46) * 0.0017, 0.026 - (y - 293) * 0.0019], 0.0038, { gold: '#b98d72', edge: null, light: null }); });
        if (side === 'side') { PT.poly(ctx, [[0.215, 0.12], [0.255, 0.05], [0.26, -0.02], [0.40, -0.02], [0.40, 0.12]], '#ab9f8d'); fillArt(ctx, lines('hfShoe'), ([x, y]) => [x / U * 1.05, 0.068 - y / U], '#5f9488', { edge: '#c9b184', w: 0.002 }); stitch(ctx, lines('qipaoShoe'), ([x, y]) => [-0.045 - x / 206, 0.045 - y / 206], 0.004, { gold: '#d2b98c', edge: null, light: null }); }
        if (side === 'back') [-1, 1].forEach((s) => PT.line(ctx, [[s * 0.178, 0], [s * 0.178, 0.2]], 0.004, 'rgba(70,44,28,0.5)', 'butt'));
      } }));

      // ---- hair pin with a jade bead and three garnet drops (viewer's left) ----
      const pin = new THREE.Group(), gold = metal('#c9a263', 0.32), red = new THREE.MeshPhysicalMaterial({ color: srgbColor('#c0302c'), roughness: 0.2, clearcoat: 0.7, envMapIntensity: 0.6 }); pin.name = 'hanfu_pin';
      const q = 1 / 9.2308 / U, at = (X, Y, z = 0) => V3((X - 255) * q, -(Y - 230) * q, z), wire = (pts, r = 0.0068, seg = 40) => pin.add(tube(pts.map(([X, Y, z = 0]) => at(X, Y, z)), r, gold, seg));
      wire([[452, 178, -0.03], [380, 208, -0.006], [330, 214], [270, 196, 0.012], [225, 150, 0.008], [185, 150], [176, 180], [200, 220, 0.008], [250, 255, 0.012], [310, 240, 0.004], [370, 212, -0.006]], 0.0072, 80);
      wire([[262, 255, 0.010], [205, 240, 0.010], [165, 195, 0.004], [120, 188], [92, 215], [95, 255], [130, 268], [158, 245]], 0.0068, 60);
      wire([[240, 270], [205, 262], [172, 262], [168, 290], [190, 302], [205, 284]], 0.005); wire([[262, 262], [310, 270], [345, 246], [372, 214]], 0.0052);
      wire([[195, 195], [215, 168], [238, 185], [222, 205]], 0.0038, 24); [[272, 166], [285, 282], [232, 286], [212, 290]].forEach(([X, Y]) => pin.add(sphere(0.0072, gold, at(X, Y, 0.004).toArray())));
      wire([[446, 180, -0.028], [462, 172, -0.034]], 0.0092, 6);
      pin.add(sphere(0.0185, jade, at(125, 230, 0.004).toArray(), [1, 1, 0.7]), sphere(0.0175, red, at(263, 214, 0.016).toArray()));
      const dang = new THREE.Group(); dang.position.copy(at(253, 270, 0.008)); const D = (X, Y) => [(X - 253) * q, -(Y - 270) * q, 0];
      [292, 312, 334, 352].forEach((Y) => { const m = mesh(new THREE.TorusGeometry(0.0062, 0.0022, 6, 14), gold); m.position.set(...D(253, Y)); m.scale.y = 1.35; m.rotation.y = Y % 4 ? 0.9 : 0; dang.add(m); });
      dang.add(sphere(0.0262, jade, D(252, 420)));
      dang.add(tube([D(188, 515), D(222, 498), D(250, 472), D(280, 498), D(314, 515)], 0.0050, gold, 24), tube([D(188, 515), D(225, 530), D(252, 505), D(280, 530), D(314, 515)], 0.0042, gold, 24));
      [[202, 520, 740, 800], [253, 520, 790, 848], [304, 520, 740, 800]].forEach(([X, a, b, y]) => {
        for (let Y = a, i = 0; Y < b; Y += 15, i++) dang.add(sphere(i % 3 ? 0.0052 : 0.0066, gold, D(X, Y), [1, 1.1, 1], 8, 6));
        const g = lathe([[0.001, 0.030], [0.004, 0.024], [0.0125, -0.006], [0.0135, -0.016], [0.0095, -0.026], [0.001, -0.030]].reverse(), red, 18); g.position.set(...D(X, y)); dang.add(g);
      });
      fuse(dang); fuse(pin); pin.add(dang);
      pin.position.set(-0.585, 0.235, 0.300); pin.rotation.set(0, -0.12, 0);
      c.head(pin, 'head'); c.onUpdate((t) => { dang.rotation.z = Math.sin(t * 2.1) * 0.05; });
    }
  });

  // ==================== 3. Cowardly Lion with the Tin Man and the Scarecrow ====================
  // companions are modelled in close-up pixels (feet on y = 0) and scaled down
  function agedMetal() {
    const rnd = seeded(77);
    const map = wafukuTexture(512, 512, (ctx) => {
      ctx.fillStyle = '#8d9092'; ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 260; i++) { const x = rnd() * 512, y = rnd() * 512, r = 10 + rnd() * 50, g = ctx.createRadialGradient(x, y, 0, x, y, r), k = rnd() < 0.5 ? '70,74,78' : '208,210,211'; g.addColorStop(0, `rgba(${k},${0.10 + rnd() * 0.13})`); g.addColorStop(1, `rgba(${k},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
      for (let i = 0; i < 60; i++) { const x = rnd() * 512, y = rnd() * 512, r = 4 + rnd() * 16, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(116,82,54,${0.12 + rnd() * 0.22})`); g.addColorStop(1, 'rgba(116,82,54,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
      ctx.lineCap = 'round'; for (let i = 0; i < 80; i++) { const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6; ctx.strokeStyle = rnd() < 0.5 ? 'rgba(235,236,236,0.4)' : 'rgba(70,66,62,0.35)'; ctx.lineWidth = 0.7 + rnd(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20); ctx.stroke(); }
    }, true);
    return new THREE.MeshStandardMaterial({ map, color: 0xffffff, roughness: 0.44, metalness: 0.5, envMapIntensity: 0.6, side: THREE.DoubleSide });
  }
  function woodMat(a = '#6f4d36', b = '#3d281a') {
    const rnd = seeded(12);
    return clothMat(wafukuTexture(256, 512, (ctx) => { ctx.fillStyle = a; ctx.fillRect(0, 0, 256, 512); for (let i = 0; i < 90; i++) { const x = rnd() * 256; ctx.strokeStyle = b; ctx.globalAlpha = 0.12 + rnd() * 0.35; ctx.lineWidth = 0.8 + rnd() * 3; ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 14 * (rnd() - 0.5), 170, x + 22 * (rnd() - 0.5), 340, x + 8 * (rnd() - 0.5), 512); ctx.stroke(); } }, true), 0.62);
  }
  function tinMan() {
    const g = new THREE.Group(), M = agedMetal(), dark = accMat('#3c3d3f', 0.55, 0.4), black = new THREE.MeshPhysicalMaterial({ color: srgbColor('#15130f'), roughness: 0.18, clearcoat: 1, envMapIntensity: 0.7 }), steel = accMat('#c3c5c6', 0.32, 0.6, { envMapIntensity: 0.9 }), red = new THREE.MeshPhysicalMaterial({ color: srgbColor('#c2202a'), roughness: 0.3, clearcoat: 0.6 }), cream = accMat('#efe6d6', 0.6), wood = woodMat('#7a553a'), iron = accMat('#6c6e70', 0.5, 0.5);
    const cyl = (r0, r1, y0, y1, m = M, seg = 40) => lathe([[r0, y0], [r1, y1]], m, seg);
    const rivet = (p, r = 9) => sphere(r, steel, p, [1, 1, 1], 10, 8);
    // --- legs ---
    [-1, 1].forEach((s) => {
      const L = new THREE.Group(); L.position.set(s * 78, 0, s < 0 ? 14 : -8); g.add(L);
      add(L, lathe([[40, 82], [54, 88], [57, 100], [57, 232], [52, 236]], M, 32), lathe([[50, 180], [66, 182], [68, 190], [68, 232], [62, 240], [50, 241]], M, 32), lathe([[48, 236], [56, 240], [57, 330], [40, 336]], M, 32));
      [[212, 68], [112, 58]].forEach(([y, r]) => { const d = lathe([[0.1, 9], [15, 9], [18, 4], [18, -6]].reverse(), steel, 16); at(d, s * (r - 1), y, 14, 0, 0, -s * PI / 2); L.add(d, at(lathe([[0.1, 12], [7, 11], [9, 7]].reverse(), dark, 10), s * (r + 1), y, 14, 0, 0, -s * PI / 2)); });
      const foot = blob((x, y, z) => { const e = Math.hypot(x / 68, y / 84, (z - 24) / 92) - 1; return Math.max(e * 60, -y); }, [0, 20, 18], M, { max: 200, nu: 36, nv: 24, uvOf: (u, v) => [u * 1.4, v] }); L.add(foot);
      L.add(at(lathe([[70, 0], [75, 3], [75, 12], [69, 16]], steel, 40), 0, 0, 24)); L.children[L.children.length - 1].scale.z = 1.28;
      L.add(tube([[-64, 14, 34], [-52, 50, 44], [0, 76, 50], [52, 50, 44], [64, 14, 34]], 2.4, dark, 24, 5));
    });
    // --- pelvis, barrel torso ---
    g.add(lathe([[0.1, 288], [60, 290], [112, 312], [140, 352]], M, 48), lathe([[140, 350], [168, 350], [173, 356], [173, 366], [164, 371], [160, 376], [158, 610], [164, 614], [167, 620], [165, 630], [156, 636], [118, 642], [66, 640]], M, 64));
    g.add(cyl(66, 66, 636, 676, dark, 32)); [645, 656, 667].forEach((y) => { const t = mesh(new THREE.TorusGeometry(66, 5, 8, 36), dark); at(t, 0, y, 0, PI / 2); g.add(t); });
    // riveted seam (viewer's right of the middle)
    const on = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    g.add(limb([[...on(158, 0.36, 380), 3], [...on(157, 0.36, 606), 3]], dark, { seg: 2, rad: 6 }));
    [400, 450, 500, 550, 596].forEach((y) => g.add(rivet(on(159, 0.50, y), 10)));
    // --- silk heart stitched on a soldered square: the gift of the 1900 book (user 12-25; the 1939 film's heart clock is not used) ---
    const heart = (k) => { const h = new THREE.Shape(); h.moveTo(0, -48 * k); h.bezierCurveTo(-14 * k, -34 * k, -40 * k, -12 * k, -40 * k, 14 * k); h.bezierCurveTo(-40 * k, 42 * k, -10 * k, 46 * k, 0, 24 * k); h.bezierCurveTo(10 * k, 46 * k, 40 * k, 42 * k, 40 * k, 14 * k); h.bezierCurveTo(40 * k, -12 * k, 14 * k, -34 * k, 0, -48 * k); return h; };
    const H = new THREE.Group(), silk = new THREE.MeshPhysicalMaterial({ color: srgbColor('#cf1f3c'), roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.8 });
    H.add(mesh(new THREE.ExtrudeGeometry(heart(0.9), { depth: 6, bevelEnabled: true, bevelThickness: 15, bevelSize: 9, bevelSegments: 8, curveSegments: 18 }), silk));
    heart(0.64).getSpacedPoints(52).forEach((p, i, all) => { const q = all[i + 1]; if (q && i % 2 === 0) H.add(limb([[p.x, p.y, 23, 1.8], [q.x, q.y, 23, 1.8]], cream, { seg: 2, rad: 5 })); });
    [[[-52, -54], [52, -54]], [[52, -54], [52, 52]], [[52, 52], [-52, 52]], [[-52, 52], [-52, -54]]].forEach(([p, q]) => H.add(limb([[p[0], p[1], -1, 3.5], [q[0], q[1], -1, 3.5]], steel, { seg: 2, rad: 6 })));
    [[-52, -54], [52, -54], [52, 52], [-52, 52]].forEach(([x, y]) => H.add(sphere(7, steel, [x, y, 0], [1, 1, 0.7], 10, 8)));
    H.position.set(...on(160, 0.94, 548)); H.rotation.y = 0.94; g.add(H);
    // --- arms: viewer's left hangs, viewer's right bends and holds the axe ---
    const finger = (h, pts, r) => h.add(limb(pts.map((p) => [...p, r]), M, { seg: 8, rad: 10 }));
    const pauldron = (s, x, y, rz) => { const p = lathe([[72, -26], [76, -18], [72, 14], [52, 42], [24, 56], [0.1, 60]], M, 32); at(p, x, y, 0, 0, 0, rz); g.add(p); g.add(rivet([x + s * 10, y - 6, 74], 13)); };
    pauldron(-1, -206, 570, 0.42); pauldron(1, 200, 580, -0.55);
    const seg = (a, b, r0, r1) => { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), l = d.length(), m = lathe([[r0 - 8, 0], [r0, 4], [r1, l - 4], [r1 - 8, l]], M, 28); m.position.copy(A); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); g.add(m); };
    const joint = (p, r) => { g.add(sphere(r, dark, p, [1, 1, 1], 20, 14)); };
    seg([-214, 590, 0], [-256, 452, 8], 46, 48); joint([-260, 440, 8], 40); seg([-264, 430, 10], [-286, 330, 24], 52, 48); g.add(sphere(20, steel, [-292, 446, 42], [1, 1, 0.5], 18, 12), rivet([-292, 446, 54], 9));
    const hl = new THREE.Group(); at(hl, -292, 318, 26, 0.1, 0.2, -0.08); hl.add(sphere(44, M, [0, -30, 0], [1, 1.05, 0.62], 24, 18)); [-30, -10, 10, 30].forEach((x, i) => finger(hl, [[x, -56, 0], [x * 1.05, -88 - (i % 3) * 4, 6], [x, -104 - (i === 1 || i === 2 ? 8 : 0), 16]], 11)); finger(hl, [[38, -10, 10], [58, -34, 22], [56, -60, 28]], 12); g.add(hl);
    seg([214, 590, 6], [272, 492, 60], 44, 46); joint([280, 482, 66], 40); seg([286, 480, 74], [330, 470, 226], 50, 46); g.add(sphere(19, steel, [262, 470, 112], [1, 1, 0.6], 18, 12));
    // axe
    const ax = new THREE.Group(); at(ax, 380, 0, 268, 0, 0.35, 0.0);
    ax.add(limb([[-58, 120, 0, 30], [-60, 180, 0, 27], [-44, 330, 0, 24], [-20, 480, 0, 24], [6, 640, 0, 25], [26, 764, 0, 27]], wood, { seg: 26, rad: 14, flat: 0.72 }));
    const blade = new THREE.Shape(); blade.moveTo(-34, 20); blade.lineTo(34, 44); blade.bezierCurveTo(70, 44, 110, 58, 170, 72); blade.bezierCurveTo(186, 10, 170, -62, 132, -104); blade.bezierCurveTo(108, -62, 74, -38, 28, -44); blade.lineTo(-32, -56); blade.lineTo(-34, 20);
    const bl = mesh(new THREE.ExtrudeGeometry(blade, { depth: 26, bevelEnabled: true, bevelThickness: 8, bevelSize: 6, bevelSegments: 3, curveSegments: 14 }), iron); bl.geometry.translate(0, 0, -13);
    { const P = bl.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) * mix(1.5, 0.10, clamp01((P.getX(i) - 10) / 150))); bl.geometry.computeVertexNormals(); }
    at(bl, 24, 720, 0, 0, 0, -0.10); ax.add(bl); g.add(ax);
    const hr = new THREE.Group(); at(hr, 352, 470, 250, 0, -0.25); hr.add(sphere(38, M, [0, 0, 0], [0.9, 1.1, 0.9], 20, 16));
    [34, 10, -14, -38].forEach((y) => finger(hr, [[-6, y, 26], [22, y, 52], [54, y, 44], [58, y, 18]], 13)); finger(hr, [[-8, 36, 12], [-4, 62, 30], [18, 66, 42]], 14); g.add(hr);
    // --- head: tin with a jaw band ---
    const hd = new THREE.Group(); at(hd, 4, 668, 6, 0.02, 0.10, 0.10); g.add(hd);
    hd.add(lathe([[0.1, 0], [178, 0], [184, 6], [190, 270], [184, 276], [0.1, 280]], M, 64));
    { // jaw band: higher at the ears, dipping under the mouth
      const top = (a) => 78 + 34 * sm01((Math.abs(a) - 0.95) / 0.45), R = 197;
      const P = (u, v) => { const a = mix(-1.62, 1.62, u), t = top(a), row = [[186, -2], [R, 0], [R, t - 6], [R - 3, t], [184, t]][Math.round(v * 4)]; return V3(Math.sin(a) * row[0], row[1], Math.cos(a) * row[0]); };
      hd.add(mesh(gridGeo(60, 4, P), M)); hd.add(tube(Array.from({ length: 30 }, (_, i) => { const a = mix(-1.58, 1.58, i / 29); return [Math.sin(a) * (R + 1), top(a) - 3, Math.cos(a) * (R + 1)]; }), 4, dark, 60, 5));
    }
    [-1, 1].forEach((s) => { const e = new THREE.Group(); at(e, s * 192, 118, 4, 0, s * PI / 2, 0); [[34, 11, 6], [22, 5, 12]].forEach(([r, q, z]) => { const t = mesh(new THREE.TorusGeometry(r, q, 10, 28), M); t.position.z = z; e.add(t); }); e.add(at(cyl(0.1, 26, 0, 0.1, dark, 20), 0, 0, 12, PI / 2)); hd.add(e); });
    const eye = (a) => { const e = sphere(31, black, on(180, a, 158), [0.95, 1.1, 0.55], 26, 18); e.rotation.y = a; hd.add(e); }; eye(-0.36); eye(0.56);
    [[-0.44, 1], [0.60, -1]].forEach(([a, s]) => { hd.add(limb([[...on(190, a - 0.15 , 204 + (s < 0 ? 14 : -8)), 6], [...on(192, a, 226), 9], [...on(190, a + 0.15, 204 + (s > 0 ? 14 : -8)), 6]], steel, { seg: 12, rad: 10 })); });
    { const n = new THREE.Group(); at(n, ...on(186, 0.12, 128), -0.05, 0.12, 0); n.add(at(lathe([[14, 86], [16, 84], [14, 78], [32, 0], [38, -6]].reverse(), iron, 24), 0, 0, 0, PI / 2)); n.add(at(lathe([[0.1, 84], [9, 85]].reverse(), black, 14), 0, 0, 0, PI / 2)); hd.add(n); }
    { const bm = new THREE.MeshStandardMaterial({ color: srgbColor('#c0565a'), transparent: true, opacity: 0.55, roughness: 0.7, map: wafukuTexture(64, 64, (c) => { const g2 = c.createRadialGradient(32, 32, 4, 32, 32, 31); g2.addColorStop(0, 'rgba(255,255,255,1)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.fillRect(0, 0, 64, 64); }), polygonOffset: true, polygonOffsetFactor: -2 });
      [-0.60, 0.80].forEach((a) => hd.add(mesh(gridGeo(8, 8, (u, v) => { const b = a + (u - 0.5) * 0.36; return V3(Math.sin(b) * 192, 104 + (v - 0.5) * 66, Math.cos(b) * 192); }), bm))); }
    [30, 70, 180, 216, 250].forEach((y) => hd.add(rivet(on(188, -1.15, y), 6)));
    // funnel hat
    const hat = new THREE.Group(); at(hat, 0, 252, 0, 0.02, 0, 0.06); hd.add(hat);
    hat.add(lathe([[0.1, 0], [196, 0], [207, 3], [210, 12], [205, 20], [196, 24], [120, 116], [62, 184], [50, 200]], M, 64));
    { const sp = lathe([[47, 0], [50, 6], [44, 20], [28, 142], [31, 146], [28, 150], [22, 144], [30, 60]], M, 32); at(sp, -2, 192, 0, 0, 0, 0.06); hat.add(sp, at(cyl(0.1, 27, 0, 0.1, dark, 20), -10, 332, 0, 0, 0, 0.06)); }
    hat.add(tube([[118, 118, 30], [128, 170, 34], [162, 186, 34], [196, 152, 34], [190, 104, 32], [166, 68, 30]], 9.5, M, 40, 10));
    { const cone = (y) => 196 - (y - 24) * 0.838, A = -0.42; hat.add(tube([24, 70, 120, 180].map((y) => on(cone(y) + 1, A - 0.12, y)), 2.6, dark, 12, 5)); [44, 88, 130, 170].forEach((y) => hat.add(rivet(on(cone(y) + 1, A, y), 8))); }
    return fuseFriend(g, hd);
  }
  // The head turns on its own (pet-play.js), so it is welded by itself. Old: one fuse() for the whole friend put every part whose
  // material the body shares (mouth, brows' ink, straw hair, hat rope) into the body, and those stayed behind when the head moved.
  function fuseFriend(g, hd) { fuse(hd); hd.traverse((o) => { if (o.isMesh) o.userData.keep = true; }); return fuse(g); }
  function burlap(hex, dark, light, n = 64) {
    const rnd = seeded(31);
    return clothMat(wafukuTexture(512, 512, (ctx) => { ctx.fillStyle = dark; ctx.fillRect(0, 0, 512, 512); const s = 512 / n;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const over = (i + j) % 2, w = s * (over ? 1.02 : 0.66), h = s * (over ? 0.66 : 1.02); ctx.fillStyle = rnd() < 0.25 ? light : hex; ctx.globalAlpha = 0.65 + rnd() * 0.35; ctx.fillRect(i * s + (s - w) / 2 + rnd() - 0.5, j * s + (s - h) / 2 + rnd() - 0.5, w, h); } }, true), 0.92);
  }
  function scarecrow() {
    const g = new THREE.Group(), face = burlap('#cdb084', '#8d7049', '#dcc49b', 72), tunic = burlap('#8d6b47', '#573e27', '#a07d56', 56), collarM = burlap('#b89a6c', '#7d6140', '#cbae80', 60), rope = accMat('#b08c5f', 0.85), straw = accMat('#d3ab58', 0.8), straw2 = accMat('#b98f42', 0.8), trouser = accMat('#5d3b2d', 0.9), shoe = accMat('#4d3529', 0.7), felt = accMat('#3f3d3c', 0.92, 0, { side: THREE.DoubleSide }), mitten = accMat('#cbbb9c', 0.95), black = new THREE.MeshPhysicalMaterial({ color: srgbColor('#17130f'), roughness: 0.2, clearcoat: 0.9 }), ink = accMat('#2a1a12', 0.8), noseM = accMat('#93362b', 0.8);
    const patch = (hex) => accMat(hex, 0.92, 0, { side: THREE.DoubleSide });
    const twist = (pts, r = 11, seg0 = 80) => { const seg = Math.round(seg0 * 0.62); // two-ply rope
      const c = new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), false, 'centripetal'), L = c.getLength(), turns = L / 46, o = new THREE.Group();
      [0, PI].forEach((ph) => { const P = []; for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPoint(t), T = c.getTangent(t), a = V3(0.13, 0.2, 1).cross(T).normalize(), b = T.clone().cross(a), q = t * turns * PI * 2 + ph; P.push(p.addScaledVector(a, Math.cos(q) * r * 0.5).addScaledVector(b, Math.sin(q) * r * 0.5)); } o.add(tube(P, r * 0.62, rope, seg, 5)); });
      return o;
    };
    const rnd = seeded(9), stalk = (p, d, l, r = 6) => { const q = V3(...d).normalize().multiplyScalar(l); return limb([[...p, r], [p[0] + q.x * 0.5, p[1] + q.y * 0.5, p[2] + q.z * 0.5 + 3, r], [p[0] + q.x, p[1] + q.y, p[2] + q.z, r * 0.8]], rnd() < 0.7 ? straw : straw2, { seg: 3, rad: 5, caps: false }); };
    const fringe = (cx, cy, cz, r, n, l, out, rz = 1) => { for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.6) / n * PI * 2; g.add(stalk([cx + Math.sin(a) * r, cy, cz + Math.cos(a) * r * rz], [Math.sin(a) * out + (rnd() - 0.5) * 0.3, -1, Math.cos(a) * out + (rnd() - 0.5) * 0.3], l * (0.75 + rnd() * 0.45), 7)); } };
    // legs, straw cuffs, shoes
    [-1, 1].forEach((s) => { const x = s * 106;
      g.add(limb([[s * 92, 370, 0, 92], [s * 98, 290, 0, 90], [x, 220, 0, 93], [x, 160, 0, 82]], trouser, { seg: 22, rad: 26 }));
      g.add(twist(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * PI * 2; return [x + Math.sin(a) * 82, 142, Math.cos(a) * 82]; }), 11)); fringe(x, 134, 0, 74, 20, 66, 0.75);
      g.add(blob((X, y, z) => Math.max((Math.pow(Math.pow(Math.abs(X / 102), 2.4) + Math.pow(Math.abs(y / 104), 2.2) + Math.pow(Math.abs((z - 30) / 128), 2.4), 1 / 2.3) - 1) * 90, -y), [0, 24, 20], shoe, { max: 260 })); g.children[g.children.length - 1].position.x = x;
      const w = mesh(new THREE.TorusGeometry(100, 7, 8, 40), ink); at(w, x, 18, 30, PI / 2); w.scale.y = 1.25; g.add(w); });
    // tunic: body and flared hem with a torn edge
    const tz = 0.80, torn = (a) => 14 * Math.sin(a * 23) * Math.sin(a * 7 + 1) + 7 * Math.sin(a * 41);
    const wrap = (rows, mat, rep = 4) => { const m = mesh(gridGeo(96, rows.length - 1, (u, v) => { const a = u * PI * 2, [r, y, t = 0, f = 0] = rows[Math.round(v * (rows.length - 1))], R = r + f * Math.cos(a * 9); return V3(Math.sin(a) * R, y + t * torn(a), Math.cos(a) * R * tz); }, (u, v) => [u * rep, v * rep * 0.42]), mat); return weldSeam(m, 96); };
    g.add(wrap([[206, 366, 0], [236, 338, 1, 10], [240, 340, 1, 10], [214, 400, 0, 7], [190, 452, 0, 3], [182, 470], [188, 500], [184, 560], [176, 640], [168, 700], [140, 742], [70, 760]], tunic, 5));
    g.add(twist(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * PI * 2; return [Math.sin(a) * 190, 466 - 5 * Math.sin(a), Math.cos(a) * 190 * tz]; }), 12, 140));
    { const z = 158, x = -88; g.add(sphere(22, rope, [x, 470, z], [1.1, 0.95, 0.8]), twist([[x - 4, 466, z + 6], [x - 26, 440, z + 16], [x - 34, 390, z + 26], [x - 46, 336, z + 36]], 11, 40), twist([[x + 4, 466, z + 6], [x + 30, 450, z + 14], [x + 34, 400, z + 24], [x + 30, 340, z + 36]], 11, 40)); }
    // lacing on the chest
    [600, 580, 556, 532].forEach((y, i) => g.add(limb([[-120 + i * 2, y - 8, 128, 6], [-104, y, 142, 7], [-84 + i, y + 6, 146, 6]], rope, { seg: 6, rad: 7 })));
    // ragged collar + rope tie
    g.add((() => { const m = mesh(gridGeo(96, 6, (u, v) => { const a = u * PI * 2, w = v, R = mix(92, 236, w) + 10 * w * Math.cos(a * 10 + 1), rag = v > 0.98 ? 0.8 * torn(a * 1.3) : 0; return V3(Math.sin(a) * (R + rag), 762 - 86 * w * w - 8 * w * Math.cos(a * 10 + 1) + rag * 0.4, Math.cos(a) * (R + rag) * mix(1, 0.86, w)); }, (u, v) => [u * 5, v * 0.7]), collarM); return weldSeam(m, 96); })());
    g.add(twist(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * PI * 2; return [Math.sin(a) * 130, 764 + 4 * Math.cos(a), Math.cos(a) * 128]; }), 12, 110));
    { const x = -66, z = 122; g.add(sphere(24, rope, [x, 756, z], [1.2, 0.8, 0.8]), twist([[x - 8, 748, z + 10], [x - 40, 700, z + 66], [x - 56, 660, z + 78], [x - 74, 604, z + 60]], 11, 50), twist([[x + 10, 748, z + 10], [x + 60, 716, z + 58], [x + 84, 680, z + 82], [x + 88, 622, z + 66]], 11, 50)); }
    // patches with cross stitches, laid on the cloth
    const lay = (surf, a, y, w, h, hex, rag = 0.10, rot = 0) => {
      const P = (u, v, o) => { const x = (u - 0.5) * w, q = (v - 0.5) * h, c = Math.cos(rot), s = Math.sin(rot); return surf(a, y, x * c - q * s, x * s + q * c, o); };
      const edge = (t) => 1 + rag * Math.sin(t * 17) * Math.sin(t * 5 + a * 9);
      g.add(mesh(gridGeo(28, 5, (u, v) => { const t = u * PI * 2, sq = 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))), k = v * 0.5 * mix(1, sq, 0.72) * edge(t); return P(0.5 + Math.cos(t) * k, 0.5 + Math.sin(t) * k, v > 0.9 ? 1 : 5); }), patch(hex)));
      for (let i = 0; i < 16; i++) { const t = (i + 0.5) / 16 * PI * 2, sq = mix(1, 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))), 0.72); const A = P(0.5 + Math.cos(t) * 0.38 * sq, 0.5 + Math.sin(t) * 0.38 * sq, 7), B = P(0.5 + Math.cos(t) * 0.60 * sq, 0.5 + Math.sin(t) * 0.60 * sq, 6); g.add(limb([[A.x, A.y, A.z, 2.8], [B.x, B.y, B.z, 2.8]], ink, { seg: 1, rad: 5 })); }
    };
    const onTunic = (a, y, dx, dy, o) => { const Y = y + dy, R = (Y < 640 ? 187 : 180) + 4 + o, b = a + dx / R; return V3(Math.sin(b) * R, Y, Math.cos(b) * R * tz); };
    lay(onTunic, 0.20, 566, 92, 92, '#5f7f55');
    const onLeg = (cx) => (a, y, dx, dy, o) => { const Y = y + dy, R = 93 + o + 2, b = a + dx / R; return V3(cx + Math.sin(b) * R, Y, Math.cos(b) * R); };
    lay(onLeg(-102), -0.25, 256, 80, 92, '#a55f33', 0.05); lay(onLeg(103), -0.10, 232, 92, 84, '#5f6e7b', 0.02);
    // arms
    const sleeve = (k) => { const m = limb(k, tunic, { seg: 24, rad: 24 }), U = m.geometry.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 2.2, U.getY(i) * 1.8); g.add(m); };
    sleeve([[-140, 676, 0, 62], [-196, 640, 44, 60], [-262, 604, 104, 62], [-300, 660, 134, 54], [-322, 700, 146, 48]]);
    g.add(twist(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * PI * 2; return [-318 + Math.sin(a) * 46, 690 + Math.sin(a) * 28, 144 + Math.cos(a) * 50]; }), 10, 60));
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; g.add(stalk([-322 + Math.sin(a) * 36, 700, 146 + Math.cos(a) * 36], [Math.sin(a) * 0.6 - 0.3, 1 - (i % 2) * 1.6, Math.cos(a) * 0.6], 42, 5)); }
    sleeve([[140, 676, 0, 66], [196, 600, 10, 66], [240, 500, 24, 66], [262, 440, 32, 58]]);
    g.add(twist(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * PI * 2; return [262 + Math.sin(a) * 58, 432 + Math.sin(a) * 20, 32 + Math.cos(a) * 58]; }), 12, 70)); fringe(268, 424, 34, 46, 16, 52, 1.1); g.add(stalk([292, 440, 60], [0.8, 1, 0.3], 60, 7), stalk([300, 436, 50], [1, 0.5, 0.2], 58, 7));
    lay((a, y, dx, dy, o) => { const c = [214 + (560 - y - dy) * 0.42, y + dy, 16], R = 67 + o, b = a + dx / 70; return V3(c[0] + Math.sin(b) * R, c[1], c[2] + Math.cos(b) * R); }, 0.45, 566, 64, 84, '#a8493f', 0.14);
    const mit = (rz, k = 1) => { const m = new THREE.Group(); m.add(blob((x, y, z) => smin(Math.hypot(x / 52, y / 66, z / 40) * 48 - 48, Math.hypot((x + 44 * k) / 20, (y - 26) / 34, z / 22) * 22 - 22, 10), [0, 0, 0], mitten, { max: 140, nu: 36, nv: 26 })); m.rotation.z = rz; return m; };
    { const m = mit(0.35); m.position.set(290, 336, 44); g.add(m); }
    g.add(limb([[-330, 716, 150, 34], [-356, 742, 160, 40], [-392, 760, 172, 40]], mitten, { seg: 12, rad: 18 }), limb([[-420, 700, 214, 28], [-428, 750, 216, 34], [-414, 792, 212, 28]], mitten, { seg: 12, rad: 18 }), limb([[-322, 742, 196, 24], [-336, 780, 214, 26], [-352, 792, 222, 22]], mitten, { seg: 10, rad: 16 }));
    // pouch of bran, pins and needles: the "brains" of the 1900 book (the film's diploma is not used)
    { const d = new THREE.Group(), sack = burlap('#cbb27c', '#8c7046', '#e3cf9d', 40), ground = accMat('#d9b56a', 0.95), pin = accMat('#d5d8da', 0.25, 0.8);
      const body = lathe([[0.1, -232], [66, -228], [104, -196], [118, -150], [104, -100], [62, -56], [40, -30], [38, 14], [48, 40], [76, 84], [70, 86], [44, 52], [30, 40]], sack, 36); d.add(body);
      d.add(twist(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * PI * 2; return [Math.sin(a) * 45, -34 + Math.sin(a) * 3, Math.cos(a) * 45]; }), 9, 70), twist([[30, -34, 34], [58, -62, 66], [64, -112, 78], [72, -150, 86]], 7, 30), twist([[14, -34, 44], [22, -74, 80], [14, -124, 104], [20, -158, 108]], 7, 30));
      for (let i = 0; i < 70; i++) { const a = i * 2.4, r = 52 * Math.sqrt((i + 0.5) / 70); d.add(sphere(9 + (i % 3) * 2, ground, [Math.sin(a) * r, 56 + (i % 5) * 3 + (52 - r) * 0.35, Math.cos(a) * r], [1.3, 0.55, 1], 7, 5)); }
      [[-30, 8, -0.5, '#e8344a'], [-8, -26, -0.15, '#ffffff'], [18, 20, 0.2, '#4a90e2'], [36, -10, 0.55, '#ffd23f'], [2, 34, 0.05, '#e8344a']].forEach(([x, z, k, c]) => { const top = [x + k * 70, 150 - Math.abs(k) * 24, z * 1.5]; d.add(limb([[x, 60, z, 3], [...top, 3]], pin, { seg: 2, rad: 6 }), sphere(11, accMat(c, 0.3), top, [1, 1, 1], 12, 10)); });
      at(d, -372, 740, 196, 0.1, 0, 0.13); g.add(d); }
    // head
    const hd = new THREE.Group(); at(hd, 14, 920, 6, 0, 0.05, -0.03); g.add(hd);
    const HR = (a, y) => { const k = clamp01(1 - Math.pow(Math.abs(y / 186), 2.3)), low = sm01((-y - 90) / 90); return 214 * Math.pow(k, 1 / 2.3) * (1 + 0.022 * low * Math.cos(a * 14)); };
    { const m = mesh(gridGeo(72, 34, (u, v) => { const a = u * PI * 2, y = -186 * Math.cos(v * PI); const r = Math.max(0.5, HR(a, y)); return V3(Math.sin(a) * r, y, Math.cos(a) * r * 0.96); }, (u, v) => [u * 5, v * 2]), face); hd.add(weldSeam(m, 72)); }
    const onH = (x, y, o = 0) => { const r = HR(0, y), z = Math.sqrt(Math.max(0, 1 - (x * x) / (r * r))) * r * 0.96; const n = V3(x / r, y / 300, z / r).normalize(); return [x + n.x * o, y + n.y * o, z + n.z * o]; };
    [[-104, 54], [82, 28]].forEach(([x, y]) => { const e = sphere(34, black, onH(x, y, -4), [0.92, 1.08, 0.5], 26, 18); e.rotation.y = x / 214; hd.add(e); });
    { const n = blob((x, y, z) => { const h = clamp01((y + 34) / 68), w = 23 * (1 - h), dy = Math.max(0, Math.abs(y) - 27); return Math.hypot(Math.max(0, Math.abs(x) - w), dy, z / 0.9) - 13 * (1 - h * 0.3); }, [0, -10, 0], noseM, { max: 70 }); at(n, ...onH(-34, 6, 6), -0.1, -0.12, 0); hd.add(n); }
    hd.add(tube([[-104, -46], [-84, -72], [-40, -92], [0, -92], [30, -74], [46, -50]].map(([x, y]) => onH(x, y, 2)), 4.4, ink, 40, 7), tube([[-116, -46], [-104, -44], [-94, -42]].map(([x, y]) => onH(x, y, 2)), 4, ink, 8, 6), tube([[34, -60], [46, -50], [58, -46]].map(([x, y]) => onH(x, y, 2)), 4, ink, 8, 6));
    [[[-134, 108], [-108, 134], [-76, 130]], [[56, 112], [92, 112], [122, 84]]].forEach((p) => hd.add(limb(p.map(([x, y], i) => [...onH(x, y, 2), i === 1 ? 11 : 6]), accMat('#4a2a1c', 0.8), { seg: 12, rad: 8 })));
    { const bm = new THREE.MeshStandardMaterial({ color: srgbColor('#d9756a'), transparent: true, opacity: 0.62, roughness: 0.9, map: wafukuTexture(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 8, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }), polygonOffset: true, polygonOffsetFactor: -2 });
      [[-140, -24, 60], [104, -58, 88]].forEach(([x, y, d]) => hd.add(mesh(gridGeo(10, 10, (u, v) => V3(...onH(x + (u - 0.5) * d, y + (v - 0.5) * d, 3))), bm))); }
    hd.add(tube([[-2, 182], [-6, 140], [-12, 118]].map(([x, y]) => onH(x, y, 1)), 2.6, ink, 12, 5));
    // straw hair under the brim
    for (let i = 0; i < 46; i++) { const a = mix(0.62, 2 * PI - 0.62, (i + rnd() * 0.8) / 46), r = 206, l = 120 + rnd() * 90; hd.add(stalk([Math.sin(a) * r * 0.92, 118, Math.cos(a) * r * 0.9], [Math.sin(a) * 0.42 + (rnd() - 0.5) * 0.2, -1, Math.cos(a) * 0.30 + (rnd() - 0.5) * 0.1], l, 9)); }
    [[-150, 0.5], [-120, 0.4], [70, -0.2]].forEach(([x, k]) => hd.add(stalk([x + 30, 158, 158], [-k, -1, 0.15], 74, 7)));
    // hat
    const hat = new THREE.Group(); at(hat, 6, 128, -6, -0.10, 0, -0.26); hd.add(hat);
    { // floppy brim: wavy, notched edge, closed thickness
      const nick = (a) => 1 - 0.07 * Math.exp(-Math.pow((a - 4.55) / 0.07, 2)) - 0.09 * Math.exp(-Math.pow((a - 4.86) / 0.05, 2)) - 0.08 * Math.exp(-Math.pow((a - 1.62) / 0.06, 2)) - 0.05 * Math.exp(-Math.pow((a - 1.9) / 0.05, 2)) + 0.012 * Math.sin(a * 13);
      const rows = [[0.50, 14], [0.75, 12], [0.97, 11], [1, 4], [1, -4], [0.97, -9], [0.75, -8], [0.50, -6]];
      const m = mesh(gridGeo(110, 7, (u, v) => { const a = u * PI * 2, [k, h] = rows[Math.round(v * 7)], R = 384 * k * (k > 0.9 ? nick(a) : 1), w = Math.pow(clamp01((k - 0.5) * 2), 1.4); return V3(Math.sin(a) * R, h + w * (26 * Math.cos(a * 2 + 0.3) - 34 + 16 * Math.sin(a * 3)), Math.cos(a) * R * 0.86); }), felt); hat.add(weldSeam(m, 110)); }
    { // crown, kinked and drooping to the viewer's right
      const c = new THREE.CatmullRomCurve3([[0, 0, 0], [-6, 90, 0], [10, 180, -6], [48, 262, -12], [120, 300, -12], [190, 262, -6], [262, 270, 0]].map((p) => V3(...p)), false, 'centripetal'), R = profile([[0, 212], [0.12, 196], [0.30, 168], [0.50, 128], [0.64, 92], [0.78, 58], [0.92, 26], [1, 5]]), A = V3(), T = V3();
      const m = mesh(gridGeo(48, 44, (u, v) => { const p = c.getPoint(v); c.getTangent(v, T); A.set(T.y, -T.x, 0).normalize(); const a = u * PI * 2, r = R(v) * (1 + 0.035 * Math.sin(v * 26 + Math.sin(a) * 2) * sm01(v * 3)); return p.addScaledVector(A, Math.sin(a) * r).add(V3(0, 0, Math.cos(a) * r * 0.94)); }), felt); hat.add(weldSeam(m, 48));
      [0, 1].forEach((k) => hat.add(twist(Array.from({ length: 33 }, (_, i) => { const a = i / 32 * PI * 2; return [Math.sin(a) * (208 - k * 5) - 2, 26 + k * 22, Math.cos(a) * (208 - k * 5) * 0.95]; }), 13, 150)));
      const pm = patch('#7d6a50'), Q = (u, v, o) => { const b = 0.18 + (u - 0.5) * 0.36 + v * 0.1, y = 120 + v * 76, r = 172 - v * 26 + o; return V3(Math.sin(b) * r + 14, y, Math.cos(b) * r * 0.95 - 4); };
      hat.add(mesh(gridGeo(6, 6, (u, v) => Q(u, v, 6)), pm)); [0.05, 0.25, 0.45, 0.65, 0.85].forEach((v) => [0, 1].forEach((u) => { const a = Q(u - 0.10, v, 8), b = Q(u + 0.12, v + 0.05, 8); hat.add(limb([[a.x, a.y, a.z, 3], [b.x, b.y, b.z, 3]], collarM, { seg: 1, rad: 5 })); })); }
    return fuseFriend(g, hd);
  }
  let lionTap = null;
  LIST.push({
    id: 'ref_lion', armMax: 1.42, armForward: true, hideBangs: true, ownBangs: true,
    // the theme-coloured chip ring and back mane showed between the tufts (worst with lego bricks): the fur has its own solid ring, so they are not drawn at all
    look: { hides: () => [maneRing, backManeMesh] }, name: '겁쟁이 사자', icon: '🦁', group: 'special', speech: '나... 나도 이제 용기가 있다구요! 🦁',
    disposeOnUnequip: true, arms: restArms({ z: -0.78, x: 0.02 }, { z: 0.08, x: -1.62 }),
    build(c) {
      const K = sheet({ r: 177, cy: 285, foot: 670 }), U = K.u, fur = furMaterial(), rnd = seeded(23);
      const BR = ['#733a1b', '#b87443'], BODY = ['#8f5c24', '#bf8644'], BEL = ['#a87f45', '#d8b57c'], CUFF = ['#7d451f', '#b97c46'], RED = ['#74101a', '#bb2a33'], YEL = ['#9c6414', '#d09641'];
      const pick = ([a, b]) => ({ c0: a, c1: b, tone: 0.86 + rnd() * 0.28 });
      // ---- fur suit: skin-tight base, short combed tufts, cream belly ----
      const suit = (x, y, z) => torsoSdf(x, y, z, false) - 0.030, cut = (y) => y - 0.985;
      const belly = (x, y, z) => z > 0.05 && Math.hypot(x / 0.215, (y - 0.555) / 0.27) < 1;
      const base = paintedSDF((x, y, z) => Math.max(suit(x, y, z), 0.14 - y, cut(y)), { min: [-0.44, 0.10, -0.30], max: [0.44, 1.02, 0.36] }, [34, 36, 27], (ctx, side, G) => {
        PT.fill(ctx, G, '#a87029'); if (side === 'front') PT.ellipse(ctx, 0, 0.555, 0.20, 0.25, '#b88e50');
      }, { zc: 0.05, px: 256, rough: 0.95, shade: () => 1 });
      const body = new THREE.Group(); body.add(base);
      const down = V3(0, -1, 0), D = (p) => V3(p.x * 0.10, -1, 0).normalize();
      const beige = (p) => clamp01((1 - Math.hypot(p.x / 0.225, (p.y - 0.555) / 0.275)) * 3 + 0.5) * (p.z > 0.05 ? 1 : 0);
      body.add(pelt(base.geometry, { len: 0.036, comb: (p) => V3(-p.x * 0.35, -1, 0), colour: (p) => (beige(p) + (rnd() - 0.5) * 0.8 > 0.5 ? BEL : BODY) }));
      const CT = [];
      // ankle cuffs: longer, darker, standing off
      [-1, 1].forEach((s) => { for (let k = 0; k < 3; k++) for (let i = 0; i < 26; i++) { const a = (i + k * 0.4 + rnd() * 0.5) / 26 * PI * 2, y = 0.205 - k * 0.022, R = 0.178, n = V3(Math.sin(a), 0.15, Math.cos(a)).normalize(); CT.push(Object.assign({ p: V3(s * 0.176 + Math.sin(a) * R, y, 0.042 + Math.cos(a) * R), n, d: V3((rnd() - 0.5) * 0.6, -1, (rnd() - 0.5) * 0.4), len: 0.10 + rnd() * 0.035, w: 0.066, rise: 0.034 + rnd() * 0.016 - k * 0.008, curl: (rnd() - 0.5) * 0.04 }, pick(CUFF))); } });
      body.add(furMesh(CT, fur, { nu: 2, nv: 3 })); body.name = 'lion_suit'; c.body(body);
      // ---- bare paws: skin material of the character, three toes ----
      const pawSdf = (x, y, z) => { let d = Math.hypot(x / 0.158, (y - 0.02) / 0.125, (z - 0.03) / 0.165) * 0.13 - 0.13; [-1, 0, 1].forEach((k) => { d = Math.min(smin(d, Math.hypot((x - k * 0.092) / 0.066, (y - 0.035) / 0.082, (z - 0.180 + 0.024 * Math.abs(k)) / 0.092) * 0.075 - 0.075, 0.005), 9); }); return Math.max(d, -y); };
      const paws = new THREE.Group(); [-1, 1].forEach((s) => { const m = blob(pawSdf, [0, 0.045, 0.08], matYellow, { nu: 72, nv: 30, max: 0.35 }); m.position.x = s * 0.176; paws.add(m); }); fuse(paws); c.body(paws);
      // ---- arms ----
      const arms = armGroups();
      // straight sleeves over the whole base arm: the old sleeve was bent for the resting pose and bared the arm when waving
      ['L', 'R'].forEach((k) => {
        const s = k === 'L' ? -1 : 1, g = arms[k];
        const sl = limb([[0, 0.02, 0, 0.12], [0, -0.09, 0, 0.142], [0, -0.17, 0, 0.150], [0, -0.225, 0, 0.142]], accMat('#a87029', 0.95), { seg: 20, rad: 22 });
        g.add(sl);
        const F2 = [];
        for (let q = 0; q < 3; q++) for (let i = 0; i < 24; i++) { const a = (i + q * 0.4 + rnd() * 0.5) / 24 * PI * 2, n = V3(Math.sin(a), 0, Math.cos(a)); F2.push(Object.assign({ p: V3(n.x * 0.140, -0.180 - q * 0.024, n.z * 0.140), n, d: V3((rnd() - 0.5) * 0.6, -1, (rnd() - 0.5) * 0.6), len: 0.072 + rnd() * 0.026, w: 0.060, rise: 0.036 + rnd() * 0.02 - q * 0.008, curl: (rnd() - 0.5) * 0.04 }, pick(CUFF))); }
        g.add(pelt(sl.geometry, { len: 0.036, colour: () => BODY }), furMesh(F2, fur, { nu: 2, nv: 3 })); g.name = `lion_arm_${k}`; void s;
      });
      c.sleeves(arms);
      // ---- mane on the chip ring: stripe-coloured fur outside, brown points around the face, beard below ----
      const mane = new THREE.Group(), M = [], ZF = 0.212; mane.name = 'lion_mane';
      const stripe = (a) => { const q = ((a / (PI / 4)) % 1 + 1.5) % 1 - 0.5; return Math.abs(q) < 0.25 ? RED : YEL; }; // a from the top
      const ring = (a, r, z) => V3(Math.sin(a) * r, Math.cos(a) * r, z);
      const nearEar = (p, r = 0.25) => p.z > 0 && Math.hypot(Math.abs(p.x) - 0.41, p.y - 0.35) < r; // keep hair off the ears
      const front = (r) => ZF - 0.02 - 0.05 * Math.pow(clamp01((r - 0.76) / 0.09), 2);
      const rad = (a) => V3(Math.sin(a), Math.cos(a), 0);
      // The mane is the lion's chip ring: it turns with maneRing (user 12-27: the ring has to spin here too), the brown points round the
      // face and the beard included (old: only the striped fur turned, then everything but the beard; a still part looked detached or
      // stuck). Only the face, forelock and bow stay. `earFur` = the tufts left out in front of the ears; they are only drawn while the ring turns,
      // so no bald spot travels round with it.
      const earFur = [], ringFur = (t) => { t.turns = true; M.push(t); }, rnd2 = seeded(61);
      const lay = (n, r0, r1, len, w, rise, colF, z = 0, o = {}) => { for (let i = 0; i < furCount(n); i++) {
        const a = (i + rnd() * 0.8) / furCount(n) * PI * 2, r = mix(r0, r1, rnd()), d = rad(a + (rnd() - 0.5) * (o.spread || 0.5)), hid = nearEar(ring(a, r, 1), 0.23);
        const q = hid ? rnd2 : rnd, t = { p: ring(a, r, front(r) + z), n: V3(Math.sin(a) * 0.12, Math.cos(a) * 0.12, 1).normalize(), d, len: len * (0.8 + q() * 0.4), w: w * (0.85 + q() * 0.3), rise: rise * (0.7 + q() * 0.6), curl: (q() - 0.5) * 0.08, wave: (q() - 0.5) * 0.03, arch: o.arch || 0.32, sag: 0.02 };
        if (hid) { const [c0, c1] = colF(a); earFur.push(Object.assign(t, { c0, c1, tone: 0.86 + q() * 0.28 })); } else ringFur(Object.assign(t, pick(colF(a))));
      } };
      // rim: across the width of the ring, standing outwards
      jitter(furCount(64), 4, 17, (u, v, r) => { const a = u * PI * 2, z = mix(-0.24, 0.20, v), n = rad(a), f = sm01((z - 0.0) / 0.2); return { p: ring(a, 0.838, z), n: n.clone(), d: V3(0, 0, mix(-1, 0.4, f)).add(rad(a + PI / 2).multiplyScalar((r() - 0.5) * 0.9)), len: 0.13 + r() * 0.05, w: 0.10 + r() * 0.03, rise: 0.075 + r() * 0.055, pow: 0.9, curl: (r() - 0.5) * 0.06, sag: 0.02, arch: 0.10, ...pick(r() < 0.12 && z < 0.05 ? BR : stripe(a)) }; }).forEach(ringFur);
      // back face
      jitter(furCount(56), 3, 19, (u, v, r) => { const a = u * PI * 2, q = mix(0.56, 0.80, v); return { p: ring(a, q, -0.245), n: V3(0, 0, -1), d: rad(a + (r() - 0.5) * 0.5), len: 0.16 + r() * 0.05, w: 0.12, rise: 0.045 + r() * 0.03, curl: (r() - 0.5) * 0.08, sag: 0.03, ...pick(stripe(a)) }; }).forEach(ringFur);
      lay(34, 0.74, 0.80, 0.18, 0.12, 0.045, stripe, 0.02, { spread: 0.6 });
      lay(26, 0.64, 0.70, 0.19, 0.12, 0.045, stripe, 0.02, { spread: 0.5 });
      lay(20, 0.68, 0.75, 0.24, 0.17, 0.040, () => BR, 0.050, { spread: 0.7, arch: 0.12 });
      lay(48, 0.535, 0.56, 0.22, 0.14, 0.045, () => BR, 0.030, { spread: 0.45, arch: 0.14 });
      lay(44, 0.545, 0.56, 0.17, 0.13, 0.070, () => BR, 0.036, { spread: 0.8 });
      lay(17, 0.575, 0.60, 0.30, 0.19, 0.080, () => BR, 0.050, { spread: 0.25 });
      // beard: long locks over the chest
      const lock = (x, y, len, w, col, z = 0, lean = 0) => { const a = Math.atan2(x, y); ringFur(Object.assign({ p: V3(x, y, ZF - 0.02 + z), n: V3(x * 0.25, 0.10, 1).normalize(), d: V3(Math.sin(a) * 0.35 + lean, -1, 0), len, w, rise: 0.055 + rnd() * 0.03, curl: (rnd() - 0.5) * 0.10, wave: 0.012 + rnd() * 0.02, arch: 0.36, pow: 1.1 }, pick(col))); };
      for (let i = 0; i < 9; i++) { const x = mix(-0.52, 0.52, i / 8); lock(x + (rnd() - 0.5) * 0.04, -0.66 + Math.abs(x) * 0.25, 0.32 + rnd() * 0.06 - Math.abs(x) * 0.15, 0.23, Math.abs(x) > 0.18 ? YEL : BR, 0.03); }
      for (let i = 0; i < 10; i++) { const x = mix(-0.36, 0.36, i / 9); lock(x + (rnd() - 0.5) * 0.03, -0.53 + x * x * 0.4, 0.42 - Math.abs(x) * 0.42 + rnd() * 0.05, 0.21, BR, 0.045, (rnd() - 0.5) * 0.15); }
      for (let i = 0; i < 9; i++) { const x = mix(-0.20, 0.20, i / 8); lock(x + (rnd() - 0.5) * 0.03, -0.505, 0.24 + rnd() * 0.20, 0.17, BR, 0.075, (rnd() - 0.5) * 0.2); }
      // pelt under the tufts, same stripes
      const RP = [[0.50, 0.224], [0.60, 0.226], [0.70, 0.226], [0.80, 0.222], [0.846, 0.19], [0.866, 0.11], [0.868, 0.02], [0.868, -0.08], [0.864, -0.17], [0.845, -0.235], [0.76, -0.264], [0.65, -0.266], [0.55, -0.266]], NA = 192;
      const under = gridGeo(NA, 12, (u, v) => { const [r, z] = RP[Math.round(v * 12)]; return ring(u * PI * 2 + 0.0164, r, z); });
      const tilt = new THREE.Group(), along = RP.reduce((o, q, i) => { o.push(i ? o[i - 1] + Math.hypot(q[0] - RP[i - 1][0], q[1] - RP[i - 1][1]) : 0); return o; }, []);
      const turn = new THREE.Group(), under2 = pelt(under, { len: (p) => (Math.hypot(p.x, p.y) < 0.55 || nearEar(p, 0.24) ? 0.010 : 0.062), layers: FUR_IS_MOBILE ? 6 : 10, droop: 1.0, comb: (p) => (Math.hypot(p.x, p.y) < 0.82 ? V3(p.x, p.y, 0).normalize() : V3(0, 0, p.z > 0 ? 0.3 : -0.8)),
        coord: (p, i) => [(i % (NA + 1)) / NA * PI * 2 * 0.72, along[(i / (NA + 1)) | 0], 0],
        colour: (p) => { const f = p.z > 0.2 && Math.hypot(p.x, p.y) < 0.66; return f ? ['#6f3a1b', '#a86a3b'] : stripe((Math.atan2(p.x, p.y) + PI * 2) % (PI * 2)) === RED ? ['#74101a', '#b3222c'] : ['#9c6414', '#c98d38']; } });
      turn.name = 'lion_ring'; M.forEach((t, k) => { t.k = k; });
      // While it turns, what must not happen depends on where a hair is NOW, not on where it grew: hair passing the ears lies flat, and
      // hair passing under an animal hat or the scarf is not drawn. At rest all of this is off and the fur is cut as before (furCut).
      const uTurn = { value: V3(1, 0, 0) }, uEdge = { value: new THREE.Vector2(9, -9) }; // cos, sin, turning · hat edge, scarf edge
      const passing = (m, isPelt) => {
        const base = m.onBeforeCompile;
        m.onBeforeCompile = (sh, r) => {
          base(sh, r); sh.uniforms.uTurn = uTurn; sh.uniforms.uEdge = uEdge;
          sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform vec3 uTurn; varying vec3 vTurned; ${isPelt ? '' : 'attribute vec3 aRoot;'}
vec3 turned(vec3 p) { return vec3(p.x * uTurn.x - p.y * uTurn.y, p.x * uTurn.y + p.y * uTurn.x, p.z); }`).replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 r = turned(${isPelt ? 'position' : 'aRoot'}); float ear = uTurn.z * step(0.0, r.z) * (1.0 - smoothstep(0.215, 0.245, length(vec2(abs(r.x) - 0.41, r.y - 0.35))));
  ${isPelt ? 'transformed -= normal * aPelt.w * 0.052 * ear;' : 'transformed = mix(transformed, aRoot, ear);'}
  ${isPelt ? '' : '// the long beard passing over the top stays behind the bow and forelock\n  transformed.z = mix(transformed.z, min(transformed.z, 0.30), uTurn.z * smoothstep(0.0, 0.25, turned(transformed).y));'}
  vTurned = turned(transformed); }`);
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uEdge; varying vec3 vTurned;')
            .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vTurned.y > uEdge.x || (vTurned.z > 0.0 && vTurned.y < uEdge.y)) discard;\n// the lower half of the round face stays clear of hair (user 12-27: the beard covered it); measured where the hair is now, so it holds mid-turn\nif (vTurned.z > 0.0 && length(vTurned.xy) < mix(0.50, 0.524 + 0.006 * sin(atan(vTurned.y, vTurned.x) * 47.0) + 0.005 * sin(atan(vTurned.y, vTurned.x) * 113.0 + 1.7), 1.0 - smoothstep(-0.3, 0.0, vTurned.y))) discard;');
        };
        m.customProgramCacheKey = () => `lion-ring-${isPelt ? 'pelt' : 'fur'}`; return m;
      };
      const ringMat = fur.clone(); ringMat.onBeforeCompile = fur.onBeforeCompile; passing(ringMat, false); passing(under2.material, true);
      const ringMesh = (list) => { const m = furMesh(list, ringMat, { nu: 3, nv: 5 }), P = m.geometry.attributes.position, per = P.count / list.length, R = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) list[(i / per) | 0].p.toArray(R, i * 3); m.geometry.setAttribute('aRoot', new THREE.BufferAttribute(R, 3)); return m; };
      const earMesh = ringMesh(earFur); earMesh.visible = false; earMesh.name = 'lion_ring_ears';
      // Turning fur takes no shadows: the shadow pass knows nothing of the flattened hair, so hair that was not drawn left dark patches
      // beside the bow while it turned (user 12-27). Its own self-shadow can hardly be seen at rest.
      const ringAll = ringMesh(M); [under2, ringAll, earMesh].forEach((m) => { m.receiveShadow = false; }); earMesh.castShadow = false;
      turn.add(under2, ringAll, earMesh);
      // back of the head: brown fur growing outwards from the crown
      { const B = []; const sd = (x, y, z) => Math.min(sdEllipsoid(x, y, z, 0, 0.02, -0.24, 0.60, 0.60, 0.60), backManeSdf(x, y, z) - 0.03), geo = blob(sd, [0, 0.02, -0.24], fur, { nu: 40, nv: 30, max: 0.9 }).geometry;
        sprinkle(geo, furCount(420), 71).filter((t) => t.p.z < -0.26).forEach(({ p, n, r, r2 }) => B.push(Object.assign({ p, n, d: V3(p.x + (r - 0.5) * 0.3, p.y - 0.12 + (r2 - 0.5) * 0.3 - 0.25, 0), len: 0.20 + r * 0.07, w: 0.13 + r2 * 0.03, rise: 0.05 + r * 0.03, curl: (r2 - 0.5) * 0.09, sag: 0.04 }, pick(BR))));
        const core = blob(sd, [0, 0.02, -0.24], accMat('#6f3b18', 0.95), { nu: 40, nv: 24, max: 0.9 }); core.scale.set(0.99, 0.99, 0.985); mane.add(furMesh(B, fur, { nu: 2, nv: 4 }), core); }
      // The shell is hollow: with the fur cut back from the chin one could look past the face into it (user 12-27). A brown lining
      // inside, from within the face out past the gap and forward to just behind the front fur, closes it from every angle.
      { const L = [[0.44, 0.09], [0.55, 0.10], [0.62, 0.13], [0.66, 0.20]], lining = mesh(gridGeo(96, 3, (u, v) => { const [r, z] = L[Math.round(v * 3)]; return ring(u * PI * 2, r, z); }), new THREE.MeshStandardMaterial({ color: srgbColor('#8a4c24'), roughness: 0.95, side: THREE.DoubleSide })); lining.name = 'lion_lining'; mane.add(lining); }
      const whole = new THREE.Group(); whole.name = 'lion_mane'; mane.name = 'lion_mane_still';
      // The hidden chip ring still catches the taps, but the fur reaches further out than it: an unseen ring catches the rim, only while worn.
      // One for all builds, because the costume is thrown away when it is taken off and the tap list only grows.
      if (!lionTap) { lionTap = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.10, 6, 40), new THREE.MeshBasicMaterial()); lionTap.name = 'lion_ring_tap'; lionTap.visible = false; lionTap.userData.part = 'mane'; lionTap.raycast = function (rc, hits) { if (COS.active && COS.active.id === 'ref_lion' && cosHead.visible) THREE.Mesh.prototype.raycast.call(this, rc, hits); }; interactiveMeshes.push(lionTap); }
      whole.add(mane, turn, lionTap); c.head(whole, 'mane');
      // under an animal hat only the lower half of the mane shows; with a scarf the beard stops at the ring, or it would bury the scarf
      c.onUpdate(() => { const hat = wrapHatOn(), scarf = !!accEquipped.neck && accessoryWins('neck');
        const key = (hat ? 'hat' : '') + (scarf ? 'scarf' : ''), drop = (p, y0, y1) => (hat && y1 > 0.02) || (scarf && p.z > 0 && y0 < -0.86);
        // the last hair's breadth of a turn counts as standing still: the full turns always end where they began
        const full = PI * 2, a = maneRing.rotation.z - Math.round(maneRing.rotation.z / full) * full, on = Math.abs(a) > 0.004;
        turn.rotation.z = on ? a : 0; uTurn.value.set(Math.cos(a), Math.sin(a), on ? 1 : 0); uEdge.value.set(on && hat ? 0.02 : 9, on && scarf ? -0.86 : -9); earMesh.visible = on;
        furCut(mane, key, drop); furCut(turn, on ? '' : key, drop); });
      // ---- forelock: Chibion's own outline in the fur of the back of the head (user decision), so colour themes and textures leave it alone ----
      { const g = new THREE.Group(), F = [], geo = new THREE.BufferGeometry(); geo.setAttribute('position', bangsGeo.attributes.position.clone()); geo.setAttribute('normal', bangsGeo.attributes.normal.clone()); if (bangsGeo.index) geo.setIndex(bangsGeo.index.clone());
        const flow = (p) => { const dx = 0.30 - p.x, dy = 0.24 - p.y, q = Math.hypot(dx, dy) || 1; return V3(dx / q * 0.95, dy / q * 0.75 - 0.45, 0.05); }; // all hair sweeps to the point on the viewer's right
        sprinkle(geo, furCount(230), 83).filter((t) => t.n.z > -0.1).sort((a, b) => a.p.y - b.p.y).forEach(({ p, n, r, r2 }) => { const low = sm01((0.42 - p.y) / 0.2);
          F.push(Object.assign({ p, n, d: flow(p).add(V3((r - 0.5) * 0.45, 0, 0)), len: mix(0.17, 0.095, low) + r * 0.03, w: 0.095 + r2 * 0.03, rise: 0.016 + r * 0.022, curl: (r2 - 0.5) * 0.06, arch: 0.22, sag: 0.01 }, pick(BR))); });
        g.add(mesh(geo, accMat('#6f3b18', 0.95)), furMesh(F, fur, { nu: 2, nv: 4 })); g.name = 'lion_forelock';
        const box = new THREE.Group(); box.add(g); c.head(box, 'mane');
        c.onUpdate(() => { const hat = accEquipped.head && accessoryWins('head') && ACC_BY_ID[accEquipped.head], mask = accEquipped.mask && ACC_BY_ID[accEquipped.mask]; g.visible = !((hat && hat.hideBangs) || (mask && mask.hideBangs)); }); }
      // ---- satin bow above the forelock ----
      const satin = new THREE.MeshPhysicalMaterial({ color: srgbColor('#b3111f'), roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.55, side: THREE.DoubleSide });
      const bow = fuse(satinBow(satin, { reach: 0.31, tail: 0.375, loopH: 0.092, knot: 0.066, drop: 0.20, depth: 0.115, open: 0.72 })); bow.name = 'lion_bow'; at(bow, 0, 126 / U, 0.42, 0.02); c.head(bow, 'head');
      // ---- badge of courage ----
      const med = new THREE.Group(), gold = metal('#c79a3e', 0.36), chest = (x, y) => { let z = 0.5; while (z > 0 && suit(x, y, z) > 0.045) z -= 0.004; return z; }; med.name = 'lion_potion';
      // square green bottle of "courage", as the book pours it; on the same ribbon (the film's medal is not used)
      const squircle = (w, h, r) => { const q = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; q.absarc(x, y, r, 0, PI / 2, false); q.absarc(-x, y, r, PI / 2, PI, false); q.absarc(-x, -y, r, PI, PI * 1.5, false); q.absarc(x, -y, r, PI * 1.5, PI * 2, false); return q; };
      const slab = (w, h, d, r, b, mat, y) => { const m = mesh(new THREE.ExtrudeGeometry(squircle(w, h, r), { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 10 }), mat); m.position.set(0, y, -d / 2); return m; };
      const glass = new THREE.MeshPhysicalMaterial({ color: srgbColor('#57c58a'), roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.55, envMapIntensity: 1.2, depthWrite: false });
      const juice = accMat('#17804a', 0.3, 0.05, { emissive: srgbColor('#0e5a32'), emissiveIntensity: 0.35 });
      const shell = slab(0.15, 0.17, 0.035, 0.03, 0.014, glass, -0.028), liquid = slab(0.13, 0.11, 0.028, 0.022, 0.008, juice, -0.053);
      const neck = mesh(new THREE.CylinderGeometry(0.027, 0.033, 0.045, 24), glass); neck.position.y = 0.089;
      const lip = mesh(new THREE.TorusGeometry(0.029, 0.007, 8, 24), gold); at(lip, 0, 0.112, 0, PI / 2);
      const cork = mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.036, 20), accMat('#a9713f', 0.9)); cork.position.y = 0.128;
      const label = mesh(new THREE.PlaneGeometry(0.128, 0.064), clothMat(wafukuTexture(512, 256, (ctx) => { ctx.fillStyle = '#f3e6c6'; ctx.fillRect(0, 0, 512, 256); ctx.strokeStyle = '#8a6a32'; ctx.lineWidth = 12; ctx.strokeRect(16, 16, 480, 224); ctx.fillStyle = '#4a2f12'; ctx.font = '700 104px "Inter", "Helvetica Neue", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Courage', 256, 134); }), 0.6)); label.position.set(0, -0.03, 0.0345);
      const ribT = clothMat(wafukuTexture(128, 128, (ctx) => { ctx.fillStyle = '#c01f30'; ctx.fillRect(0, 0, 128, 128); ctx.fillStyle = '#ecebe8'; ctx.fillRect(42, 0, 44, 128); ctx.fillStyle = 'rgba(0,0,0,0.07)'; for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1.6); }), 0.6);
      const ribbonM = mesh(gridGeo(12, 10, (u, v) => { const w = mix(0.022, 0.080, sm01(v * 2.2)); return V3((u - 0.5) * 2 * w, 0.140 + v * 0.17, 0.010 + 0.004 * Math.sin(u * PI)); }), ribT);
      add(med, liquid, shell, neck, lip, cork, label, ribbonM); const mx = 43 / U, my = K.y(543); at(med, mx, my, chest(mx, my - 0.05) + 0.045, 0.0, 0.42, 0.02); c.body(med);
      // ---- tail: skin-coloured stem sweeping to the viewer's left, flame of hair ----
      const tail = new THREE.Group(); tail.name = 'lion_tail';
      const stem = [[0, 0, 0], [-0.08, -0.05, -0.16], [-0.32, -0.10, -0.25], [-0.54, 0.00, -0.25], [-0.68, 0.18, -0.21]];
      tail.add(tube(stem, 0.043, matYellow, 40, 16)); const FL = ['#c04c0b', '#f0983a'], H = [], tip = new THREE.Group(); at(tip, -0.685, 0.185, -0.21, 0, 0, 0.42);
      tip.add(lathe([[0.001, -0.03], [0.05, -0.01], [0.092, 0.05], [0.10, 0.12], [0.07, 0.20], [0.001, 0.28]], accMat('#b4480c', 0.9), 20));
      [[34, 0.03, -0.02, 0.17, 0.10], [34, 0.075, 0.03, 0.22, 0.11], [30, 0.095, 0.10, 0.24, 0.11], [16, 0.06, 0.18, 0.24, 0.10]].forEach(([n, r, y, len, w]) => { for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.7) / n * PI * 2, nn = V3(Math.sin(a), 0, Math.cos(a)); H.push(Object.assign({ p: V3(nn.x * r, y, nn.z * r), n: nn, d: V3(0.0, 1, 0), len: len * (0.8 + rnd() * 0.4), w, rise: (y < 0.05 ? 0.055 : 0.005) - 0.05 * (y > 0.09 ? 1 : 0) + rnd() * 0.02, curl: (rnd() - 0.5) * 0.10 }, pick(FL))); } });
      const fl = furMesh(H, fur, { nu: 2, nv: 5 }); { const P = fl.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) + 0.9 * Math.pow(Math.max(0, y - 0.08), 2) * (1 + P.getX(i) * 2)); } fl.geometry.computeBoundingSphere(); } tip.add(fl); tail.add(tip); c.tail(tail);
      // ---- friends on the stand ----
      const a3 = 1 / 5.405 / U, a4 = 1 / 6.25 / U, tin = tinMan(), scare = scarecrow(); tin.name = 'lion_tinman'; scare.name = 'lion_scarecrow';
      // the stand is as wide as the photo's again (1.5 times, user 12-25), so the friends keep the photo's size and place
      tin.scale.setScalar(a3); at(tin, -1.02, 0, 0.18, 0, 0.36); scare.scale.setScalar(a4); at(scare, 1.02, 0, 0.18, 0, -0.35);
      c.floor(tin); c.floor(scare); void down; void D;
    }
  });

  // ==================== 4. Peter Pan with the fairy ====================
  // The fairy: our own design (user 12-26: a general fairy with no copyright problem, and smaller). From J. M. Barrie's 1911 text she
  // keeps only "a girl", hand-sized, a ball of light and a voice like bells: hence a bluebell flower for a dress, and a soft glow.
  // Do not bring back the old one: green leaf mini dress, shoes with white pompoms and swirl wings are the 1953 film's design.
  // Units: 1 = her height, y 0 = toes; she faces +z.
  function fairy() {
    const g = new THREE.Group(), skin = accMat('#f6cda9', 0.62), hair = accMat('#5f3b27', 0.52), ink = accMat('#2c1a18', 0.35), white = accMat('#fffaf0', 0.7), pink = accMat('#f19a8e', 0.9);
    const bell = clothMat(wafukuTexture(768, 256, (x) => {
      const q = x.createLinearGradient(0, 0, 0, 256); [[0, '#5a5fc4'], [0.45, '#7f86e4'], [0.8, '#a9adf6'], [1, '#d5d3ff']].forEach((s) => q.addColorStop(...s)); x.fillStyle = q; x.fillRect(0, 0, 768, 256); x.lineCap = 'round';
      for (let p = 0; p < 6; p++) for (let k = -3; k <= 3; k++) { x.strokeStyle = k ? 'rgba(70,66,170,0.20)' : 'rgba(62,58,165,0.42)'; x.lineWidth = k ? 2 : 4; x.beginPath(); x.moveTo((p + 0.5) * 128 + k * 9, 60); x.quadraticCurveTo((p + 0.5) * 128 + k * 17, 160, (p + 0.5) * 128 + k * 13, 246 - Math.abs(k) * 10); x.stroke(); }
    }), 0.6);
    // ---- dress: an upside-down bluebell with six petals curling out at the hem ----
    const DR = profile([[0, 0.080], [0.10, 0.086], [0.26, 0.066], [0.45, 0.112], [0.70, 0.158], [0.90, 0.182], [1, 0.200]]);
    g.add(weldSeam(mesh(gridGeo(96, 26, (u, v) => {
      const p = 1 - v, a = u * PI * 2, q = ((u * 6) % 1) * 2 - 1, tip = 1 - Math.pow(Math.abs(q), 1.7), low = sm01((p - 0.62) / 0.38);
      const r = DR(p) + 0.042 * tip * low * low - 0.016 * Math.exp(-Math.pow((1 - Math.abs(q)) / 0.16, 2)) * sm01((p - 0.25) / 0.3);
      return V3(Math.sin(a) * r, 0.625 - 0.315 * p - 0.075 * tip * low + 0.022 * tip * Math.pow(low, 6), Math.cos(a) * r * 0.94);
    }), bell), 96));
    // small petals round the shoulders
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * PI * 2; g.add(mesh(gridGeo(8, 8, (u, v) => { const k = u * 2 - 1, w = 0.040 * Math.sin((0.18 + 0.82 * (1 - v)) * PI * 0.98), r = 0.070 + 0.062 * Math.sin((1 - v) * 1.7), b = a + k * w / r; return V3(Math.sin(b) * r, 0.638 - 0.050 * Math.pow(1 - v, 1.5), Math.cos(b) * r * 0.94); }, (u, v) => [i / 8 + u * 0.1, v * 0.35]), bell)); }
    // ---- neck, arms, legs (bare feet) ----
    const L = (k, m = skin) => g.add(limb(k, m, { seg: 14, rad: 12 }));
    L([[0, 0.58, 0, 0.040], [0, 0.70, 0, 0.032]]);
    L([[-0.070, 0.592, 0.004, 0.027], [-0.135, 0.590, 0.040, 0.024], [-0.195, 0.650, 0.070, 0.020], [-0.222, 0.705, 0.078, 0.019]]); g.add(sphere(0.029, skin, [-0.229, 0.728, 0.080], [0.9, 1.1, 0.8], 14, 10));
    L([[0.070, 0.592, 0.004, 0.027], [0.135, 0.545, 0.020, 0.024], [0.205, 0.530, 0.050, 0.019]]); g.add(sphere(0.028, skin, [0.230, 0.533, 0.058], [1.1, 0.8, 0.9], 14, 10));
    L([[-0.040, 0.38, 0.000, 0.040], [-0.044, 0.22, 0.020, 0.032], [-0.046, 0.09, -0.012, 0.022], [-0.046, 0.055, -0.004, 0.024], [-0.046, 0.010, 0.026, 0.014]]);
    L([[0.040, 0.38, 0.000, 0.040], [0.046, 0.24, 0.045, 0.032], [0.050, 0.16, -0.050, 0.022], [0.050, 0.140, -0.085, 0.024], [0.050, 0.090, -0.108, 0.014]]);
    // ---- head ----
    const hd = new THREE.Group(), R = 0.185, on = (x, y, o = 0) => [x, y, Math.sqrt(Math.max(0, R * R - x * x - y * y)) + o]; at(hd, 0, 0.822, 0.012, 0, 0, 0.06); g.add(hd);
    hd.add(sphere(R, skin, [0, 0, 0], [1, 1, 1], 36, 26));
    [-1, 1].forEach((s) => {
      hd.add(sphere(0.029, ink, on(s * 0.070, -0.030, -0.004), [0.86, 1.2, 0.5], 18, 14), sphere(0.0095, white, on(s * 0.070 - 0.008, -0.016, 0.009), [1, 1, 0.5], 10, 8));
      hd.add(limb([[...on(s * 0.045, 0.030, 0.001), 0.0045], [...on(s * 0.070, 0.038, 0.001), 0.0055], [...on(s * 0.096, 0.030, 0.001), 0.0040]], hair, { seg: 8, rad: 6 }));
      hd.add(mesh(gridGeo(18, 3, (u, v) => { const t = u * PI * 2; return V3(...on(s * 0.112 + Math.cos(t) * 0.027 * v, -0.078 + Math.sin(t) * 0.021 * v, 0.0025)); }), pink));
    });
    hd.children.forEach((o) => { if (o.material === pink) o.material.side = THREE.DoubleSide; });
    hd.add(sphere(0.010, skin, on(0, -0.052, 0.002), [1, 0.9, 1], 10, 8), limb([[-0.034, -0.084], [-0.018, -0.098], [0, -0.103], [0.018, -0.098], [0.034, -0.084]].map(([x, y]) => [...on(x, y, 0.001), 0.0052]), ink, { seg: 14, rad: 6 }));
    // hair: a shell with an open face and a side parting, loose locks blown back
    hd.add(weldSeam(mesh(gridGeo(84, 60, (u, v) => {
      const a = u * PI * 2 + PI, b = v * PI, x = Math.sin(b) * Math.sin(a), y = -Math.cos(b), z = Math.sin(b) * Math.cos(a);
      const line = 0.50 - 0.62 * Math.pow(Math.abs(x - 0.22), 1.25) - (x > 0.22 ? 0.25 * (x - 0.22) : 0), face = z > 0 ? sm01((line - y) / 0.10) * sm01((0.80 - Math.abs(x)) / 0.10) : 0, under = sm01((-0.62 - y) / 0.2);
      const wave = 0.0035 * Math.sin(Math.atan2(x - 0.22, z + 0.15) * 16) * (1 - y * y * 0.6), r = mix(0.211 + 0.010 * y + wave, 0.165, Math.max(face, under)); return V3(x * r, y * r, z * r - 0.004);
    }), hair), 84));
    [[-0.150, -0.02, -0.06, -0.235, -0.20, -0.10, -0.215, -0.36, -0.12, 0.052], [-0.10, -0.04, -0.13, -0.165, -0.24, -0.19, -0.120, -0.42, -0.23, 0.060], [0, -0.04, -0.15, 0.00, -0.26, -0.22, 0.045, -0.46, -0.26, 0.066], [0.10, -0.04, -0.13, 0.175, -0.24, -0.19, 0.215, -0.41, -0.22, 0.060], [0.150, -0.02, -0.06, 0.240, -0.19, -0.10, 0.285, -0.33, -0.12, 0.052], [-0.165, 0.0, 0.02, -0.205, -0.12, 0.03, -0.175, -0.225, 0.045, 0.034], [0.165, 0.0, 0.02, 0.205, -0.12, 0.03, 0.225, -0.215, 0.040, 0.034]]
      .forEach(([a, b, c, d, e, f, x, y, z, r]) => hd.add(limb([[a, b, c, r], [d, e, f, r * 0.92], [x, y, z, r * 0.42], [x + Math.sign(x || 1) * 0.035, y - 0.012, z, r * 0.12]], hair, { seg: 18, rad: 12 })));
    // rolled edge along the parting (it also hides the shell's coarse edge) and one broad mass behind, so the locks read as hair
    { const edge = (xs) => limb(xs.map(([x, y], i) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), k = 0.199; return [x * k, y * k, z * k - 0.002, [0.012, 0.021, 0.024, 0.023, 0.022, 0.018][i]]; }), hair, { seg: 26, rad: 10 }), ln = (x) => 0.50 - 0.62 * Math.pow(Math.abs(x - 0.22), 1.25) - (x > 0.22 ? 0.25 * (x - 0.22) : 0);
      hd.add(edge([[0.24, 0.62], [0.05, ln(0.05) + 0.03], [-0.28, ln(-0.28)], [-0.58, ln(-0.58)], [-0.80, -0.14], [-0.86, -0.42]]), edge([[0.20, 0.62], [0.32, ln(0.32) + 0.04], [0.52, ln(0.52)], [0.70, ln(0.70)], [0.82, -0.10], [0.86, -0.42]])); }
    hd.add(blob((x, y, z) => sdEllipsoid(x, y, z, 0, -0.17, -0.135, 0.185, 0.25, 0.075), [0, -0.17, -0.135], hair, { nu: 30, nv: 20, max: 0.4 }));
    // one white blossom in the hair
    { const f = new THREE.Group(); at(f, 0.165, 0.105, 0.085, -0.45, 1.0, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; f.add(sphere(0.026, white, [Math.cos(a) * 0.027, Math.sin(a) * 0.027, 0.004], [1, 1, 0.42], 12, 8)); } f.add(sphere(0.016, accMat('#f2b04e', 0.8), [0, 0, 0.012], [1, 1, 0.7], 10, 8)); hd.add(f); }
    fuse(g);
    // ---- butterfly wings: one picture, mirrored ----
    const wmap = wafukuTexture(512, 1024, (c) => {
      c.setTransform(1000, 0, 0, -1000, 0, 1010); // x 0…0.512 outwards, y −0.014…1.01 up, wing root at (0.03, 0.50)
      const up = [[0.03, 0.50], [0.10, 0.70], [0.21, 0.88], [0.34, 0.975], [0.45, 0.975], [0.485, 0.90], [0.455, 0.82], [0.465, 0.74], [0.41, 0.67], [0.395, 0.59], [0.31, 0.535], [0.18, 0.49]], lo = [[0.03, 0.51], [0.17, 0.50], [0.30, 0.475], [0.375, 0.41], [0.365, 0.33], [0.315, 0.29], [0.29, 0.21], [0.225, 0.175], [0.16, 0.23], [0.10, 0.34]];
      const shape = (p) => { c.beginPath(); p.forEach((q, i) => { const n = p[(i + 1) % p.length], l = p[(i + p.length - 1) % p.length]; if (!i) c.moveTo((l[0] + q[0]) / 2, (l[1] + q[1]) / 2); c.quadraticCurveTo(q[0], q[1], (q[0] + n[0]) / 2, (q[1] + n[1]) / 2); }); c.closePath(); };
      [lo, up].forEach((p) => {
        c.save(); shape(p); c.clip(); const q = c.createRadialGradient(0.03, 0.50, 0.02, 0.03, 0.50, p === up ? 0.62 : 0.42); [[0, 'rgba(255,248,226,0.95)'], [0.45, 'rgba(255,214,178,0.86)'], [0.78, 'rgba(250,164,160,0.86)'], [1, 'rgba(206,130,190,0.92)']].forEach((s) => q.addColorStop(...s)); c.fillStyle = q; c.fillRect(0, 0, 0.52, 1.02);
        c.lineCap = 'round'; c.strokeStyle = 'rgba(150,78,130,0.55)'; c.lineWidth = 0.006; p.slice(1).forEach(([x, y], i) => { if (i % 2 === 0) { c.beginPath(); c.moveTo(0.03, 0.50); c.quadraticCurveTo(x * 0.5 + 0.02, y * 0.5 + 0.25 + (y - 0.5) * 0.10, x, y); c.stroke(); } });
        p.slice(2, -1).forEach(([x, y]) => { c.fillStyle = 'rgba(255,250,236,0.92)'; c.beginPath(); c.arc(mix(0.03, x, 0.86), mix(0.50, y, 0.86), 0.011, 0, 7); c.fill(); });
        c.restore(); shape(p); c.strokeStyle = 'rgba(142,70,128,0.95)'; c.lineWidth = 0.014; c.stroke();
      });
    });
    const wm = new THREE.MeshPhysicalMaterial({ map: wmap, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.4, metalness: 0, emissive: srgbColor('#ffffff'), emissiveMap: wmap, emissiveIntensity: 0.22, envMapIntensity: 0.4 });
    g.userData.wings = [-1, 1].map((s) => { const w = new THREE.Group(), m = mesh(gridGeo(10, 10, (u, v) => V3(s * u * 0.512, v * 1.024 - 0.014 - 0.50, 0.05 * Math.sin(u * 2.4))), wm); m.castShadow = false; w.add(m); w.position.set(0, 0.56, -0.075); g.add(w); return w; });
    return g;
  }
  LIST.push({
    id: 'ref_pan', armMax: 1.55, name: '피터팬', icon: '🧚', group: 'special', speech: '네버랜드로 떠나 볼까요? 별빛 가루 솔솔~ ✨',
    disposeOnUnequip: true,
    build(c) {
      // front close-up: 3.4211 px per sheet px, origin (540, 430); the body axis is at X 730, the front middle at X 805
      const K = sheet({ r: 187, cy: 316, foot: 690 }), U = K.u, q2 = 1 / 3.42105 / U, X2 = (X) => (X - 805) * q2 * 1.03, Y2 = (Y) => K.y(430 + Y / 3.42105);
      const green = leather('#497432', { dark: '#24491c', light: '#86ab4e', k: 0.22, rough: 0.5, bump: 0.0035, seed: 4 }), greenD = leather('#2f5729', { dark: '#152f14', light: '#4d7a3a', k: 0.20, rough: 0.6, bump: 0.0035, seed: 6 }), brown = leather('#6d4029', { dark: '#3a1e12', light: '#96643f', k: 0.20, rough: 0.48, bump: 0.003, seed: 7 }), brownD = leather('#5a3320', { dark: '#2f1910', light: '#83553a', k: 0.18, rough: 0.5, bump: 0.003, seed: 10 }), gold = metal('#b8924c', 0.36);
      const S = surfaceOf(columnSdf({ pad: 0.022, k: 0.04, n: 2.3, a: profile([[0.20, 0.372], [0.40, 0.352], [0.52, 0.342], [0.66, 0.352], [0.80, 0.345], [0.92, 0.29], [1.02, 0.20]]), b: profile([[0.20, 0.318], [0.40, 0.292], [0.52, 0.276], [0.66, 0.272], [0.80, 0.235], [0.92, 0.20], [1.02, 0.17]]) }), 0.10, 1.04, 144, 44);
      const uvT = (g, ku, kv) => { const T = g.geometry.attributes.uv; for (let i = 0; i < T.count; i++) T.setXY(i, T.getX(i) * ku, T.getY(i) * kv); return g; };
      // ---- trousers and tunic ----
      const legs = paintedSDF((x, y, z) => Math.max(torsoSdf(x, y, z, false) - 0.012, 0.10 - y, y - 0.52), { min: [-0.38, 0.06, -0.24], max: [0.38, 0.55, 0.32] }, [42, 28, 30], (ctx, side, G) => PT.fill(ctx, G, '#335c2c'), { zc: 0.05, px: 64, rough: 0.6, shade: () => 1 });
      { const g = legs.geometry, P = g.attributes.position, T = g.attributes.uv; for (let i = 0; i < P.count; i++) T.setXY(i, Math.atan2(P.getX(i), P.getZ(i)) * 0.6, P.getY(i) * 1.4); g.deleteAttribute('color'); legs.material = greenD; } c.body(legs);
      const tunic = new THREE.Group(); tunic.name = 'pan_tunic';
      tunic.add(uvT(weldSeam(drape(S, { aL: -PI, aR: PI, y0: 0.44, y1: 0.99, nu: 120, nv: 26, mat: green, ty0: 0, ty1: 1, lift: (a, y) => 0.006 * Math.sin(a * 9 + y * 8) * sm01((0.62 - y) / 0.12) }), 120), 3, 1.4));
      // skirt cut into leaf points: tips at X 600, 810, 970 of the photo
      const NL = 9, tip = (u) => { const t = Math.abs(((u * NL) % 1) * 2 - 1); return t; }, sk0 = (u) => mix(0.262 + 0.022 * Math.sin(Math.floor(u * NL + 0.5) * 2.3), 0.392, Math.pow(1 - tip(u + 0.5 / NL), 0) * Math.pow(tip(u + 0.5 / NL), 1.25));
      const skirt = (off, lift, y0f, m) => uvT(weldSeam(drape(S, { aL: -PI + off, aR: PI + off, y0: y0f, y1: 0.50, nu: 216, nv: 14, mat: m, ty0: 0, ty1: 1, hem: 0.016, lift: (a, y) => { const u = ((a - off + PI) / (2 * PI) % 1 + 1) % 1, t = tip(u + 0.5 / NL), k = clamp01((0.50 - y) / 0.24); return lift + k * (0.030 * (1 - t * t) + 0.012); } }), 216), 3, 1.4);
      tunic.add(skirt(0, 0.006, sk0, green), skirt(PI / NL, -0.012, (u) => sk0(u) + 0.022, greenD));
      // V neck: skin patch, rolled edge, crossed laces
      const vB = Y2(338), vw = (y) => 0.004 + 0.082 * clamp01((y - vB) / (Y2(235) - vB));
      const skinV = frontPiece(S, { xL: (y) => -vw(y), xR: (y) => vw(y), y0: vB, y1: 0.93, lift: 0.004, thick: 0.004, nu: 12, nv: 14, mat: matTorso }); skinOf(skinV, '#e6cf86');
      tunic.add(skinV); const onS = (x, y, o) => S.p(S.at(x, y), y, o);
      [-1, 1].forEach((s) => tunic.add(tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => { const y = mix(vB, 0.93, t); return onS(s * (vw(y) + 0.003), y, 0.006); }), 0.0085, green, 24, 8)));
      tunic.add(tube([[0, vB + 0.004], [0.002, vB - 0.05], [-0.001, vB - 0.10]].map(([x, y]) => onS(x, y, 0.004)), 0.0035, greenD, 12, 6));
      const lace = (a, b, o) => tunic.add(limb([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b].map(([X, Y], i) => [...onS(X2(X), Y2(Y), i === 1 ? o + 0.012 : o).toArray(), 0.0085]), brownD, { seg: 14, rad: 10 })); lace([748, 328], [846, 368], 0.012); lace([760, 376], [842, 320], 0.020);
      // collar flaps
      const lowL = profile([[X2(560), Y2(250)], [X2(600), Y2(266)], [X2(664), Y2(328)], [X2(735), Y2(290)], [X2(775), Y2(312)]]), lowR = profile([[X2(812), Y2(312)], [X2(836), Y2(284)], [X2(862), Y2(262)], [X2(916), Y2(302)], [X2(960), Y2(252)]]);
      [[X2(560), X2(772), lowL], [X2(818), X2(965), lowR]].forEach(([a, b, low]) => { const m = frontPiece(S, { xL: a, xR: b, y0: (u) => low(mix(a, b, u)), y1: 0.95, lift: (x, y) => 0.012 + 0.012 * sm01((0.86 - y) / 0.06), thick: 0.010, nu: 34, nv: 10, mat: green }); tunic.add(uvT(m, 0.8, 0.5)); });
      c.body(tunic);
      // ---- belt, buckle, dagger ----
      const belt = new THREE.Group(), B0 = Y2(520), B1 = Y2(452), bm = (B0 + B1) / 2; belt.name = 'pan_belt';
      const band = (aL, aR, y0, y1, o, nu) => { const row = [[y0 + 0.004, -0.004], [y0, 0.004], [y0 + 0.006, 0.013], [(y0 + y1) / 2, 0.016], [y1 - 0.006, 0.013], [y1, 0.004], [y1 - 0.004, -0.004]]; return mesh(gridGeo(nu, 6, (u, v) => { const [y, l] = row[Math.round(v * 6)]; return S.p(mix(aL, aR, u), y, l + o); }, (u, v) => [u * 3, v * 0.35]), brown); };
      belt.add(weldSeam(band(-PI, PI, B0, B1, 0.004, 120), 120), band(0.10, 0.62, B0 + 0.004, B1 - 0.004, 0.016, 24));
      { const h = mesh(new THREE.TorusGeometry(0.0075, 0.0035, 8, 18), brownD); pinTo(h, S, S.at(X2(716), bm), bm, 0.020); belt.add(h); const d = sphere(0.0075, accMat('#1f100a', 0.9), [0, 0, 0], [1, 1, 0.4], 12, 8); pinTo(d, S, S.at(X2(716), bm), bm, 0.018); belt.add(d); }
      { const bk = new THREE.Group(), pts = roundRect(0.066, 0.052, 0.016).map(([x, y]) => [x, y, 0]); bk.add(tube(pts, 0.0095, gold, 90, 10, true)); bk.add(limb([[-0.062, 0, 0.004, 0.0075], [-0.03, 0.002, 0.012, 0.0080], [-0.008, 0, 0.010, 0.0065]], gold, { seg: 12, rad: 10 })); pinTo(bk, S, S.at(X2(818), bm), bm, 0.030); belt.add(bk); }
      { const dg = new THREE.Group(), a = 1; dg.add(sphere(0.034, gold, [0, 0.186, 0], [1, 0.86, 0.9], 22, 16), limb([[0, 0.160, 0, 0.022], [0, 0.150, 0, 0.029], [0, 0.143, 0, 0.025], [0, 0.128, 0, 0.031], [0, 0.118, 0, 0.026], [0, 0.102, 0, 0.032], [0, 0.090, 0, 0.028]], brownD, { seg: 30, rad: 18 }));
        dg.add(limb([[-0.070, 0.074, 0, 0.0185], [-0.045, 0.073, 0, 0.0155], [0, 0.072, 0, 0.018], [0.045, 0.073, 0, 0.0155], [0.070, 0.074, 0, 0.0185]], gold, { seg: 24, rad: 14 }));
        const sh = plate([[-0.046, 0.052], [0.046, 0.052], [0.046, 0.0], [0.040, -0.070], [0.018, -0.150], [0, -0.176], [-0.020, -0.150], [-0.040, -0.070], [-0.046, 0.0]], brownD, { depth: 0.022, bevel: 0.012 }), cf = plate(roundRect(0.050, 0.022, 0.006), brown, { depth: 0.036, bevel: 0.010 }); cf.position.y = 0.036; dg.add(sh, cf);
        const x = X2(604), y = Y2(505), n = S.at(x, y); pinTo(dg, S, n, y, 0.052); dg.rotateZ(-0.46); belt.add(dg); void a;
        belt.add(tube([[600, 560], [640, 562], [672, 545], [694, 518]].map(([X, Y]) => onS(X2(X), Y2(Y), 0.030)), 0.012, brown, 20, 8)); }
      fuse(belt); c.body(belt);
      // ---- boots with folded cuffs ----
      const boots = new THREE.Group(); boots.name = 'pan_boots';
      [-1, 1].forEach((s) => {
        const g = new THREE.Group(); g.position.x = s * 0.180;
        g.add(blob((x, y, z) => { const foot = Math.pow(Math.pow(Math.abs(x / 0.152), 2.3) + Math.pow(Math.abs((y - 0.035) / 0.112), 2.3) + Math.pow(Math.abs((z - 0.075) / 0.205), 2.3), 1 / 2.3) * 0.12 - 0.12, shaft = Math.max(Math.hypot(x, z - 0.035) - 0.170, y - 0.215); return Math.max(smin(foot, shaft, 0.045), -y); }, [0, 0.09, 0.05], brown, { nu: 56, nv: 34, max: 0.4, uvOf: (u, v) => [u * 1.6, v] }));
        const sole = slab(0.150, 0.203, 0.016, 2.4); const sm = mesh(sole, brownD); sm.position.set(0, -0.002, 0.075); g.add(sm);
        const rows = [[0.150, 0.225], [0.164, 0.236], [0.180, 0.229], [0.190, 0.196], [0.195, 0.150], [0.189, 0.143], [0.168, 0.150]];
        g.add(weldSeam(mesh(gridGeo(84, 6, (u, v) => { const a = u * PI * 2 + PI, j = Math.round(v * 6), [r, y] = rows[j], da = Math.atan2(Math.sin(a - 0.12), Math.cos(a - 0.12)), nt = Math.exp(-Math.pow(da / 0.13, 2)), fl = Math.exp(-Math.pow((Math.abs(da) - 0.22) / 0.16, 2)), low = clamp01((0.235 - y) / 0.09); return V3(Math.sin(a) * (r + low * (fl * 0.010 - nt * 0.010)), y + low * (nt * 0.034 - fl * 0.008), 0.040 + Math.cos(a) * (r + low * (fl * 0.020 - nt * 0.014)) * 1.02); }, (u, v) => [u * 2, v * 0.4]), brown), 84));
        boots.add(g);
      }); fuse(boots); c.body(boots);
      // ---- arms ----
      const arms = armGroups(); // Chibion's own arms and hands, moving as usual (user decision; old: hip hand and open palm from the photo)
      const cap = (n = 7, len = 0.115, flare = 0.34) => { // leaf-cut cap sleeve along −y
        const m = mesh(gridGeo(112, 9, (u, v) => { const a = u * PI * 2, t = Math.abs(((u * n) % 1) * 2 - 1), L = len * (1 - 0.52 * Math.pow(1 - t, 1.1)), k = Math.min(1, v / 0.9), r = 0.118 + 0.040 * k + flare * 0.10 * k * k * (0.5 + 0.5 * t) - (v > 0.95 ? 0.010 : 0); return V3(Math.sin(a) * r, 0.045 - k * (L + 0.045), Math.cos(a) * r); }, (u, v) => [u * 2, v * 0.6]), green);
        const I = m.geometry.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } m.geometry.computeVertexNormals(); return weldSeam(m, 112); };
      arms.L.add(cap()); arms.R.add(cap());
      c.sleeves(arms);
      // ---- hat on the ring's upper left. Axis h points away from the ring centre, w runs along the rim ----
      const hat = new THREE.Group(), felt = leather('#3f7a3a', { dark: '#1f4a22', light: '#6fa75c', k: 0.24, rough: 0.55, bump: 0.008, seed: 14 }); hat.name = 'pan_hat';
      { const ZR = -0.02, wob = (a) => Math.sin(a * 2 + 0.7) * 0.012;
        // brim: hugs the rim (r 0.80 on the ring's faces), upper edge flares; long point on the viewer's right
        const bottom = (a) => { const w = -Math.cos(a) * 0.470, z = Math.sin(a) * 0.268; return [w - 0.004, Math.sqrt(0.815 * 0.815 - w * w) + 0.085 * Math.pow(Math.abs(Math.cos(a)), 6), z]; };
        const hgt = (a) => { const w = -Math.cos(a); return mix(0.178, 0.105, sm01((w + 1) / 1.7)) + 0.055 * Math.exp(-Math.pow((w - 1) / 0.12, 2)); };
        const rows = [[0.0, -0.012], [0, 0.0], [0.10, 0.018], [0.5, 0.034], [0.92, 0.044], [1.0, 0.040], [1.0, 0.026], [0.85, 0.012], [0.45, -0.012], [0.25, -0.030]];
        const m = mesh(gridGeo(120, rows.length - 1, (u, v) => { const a = u * PI * 2, [k, o] = rows[Math.round(v * (rows.length - 1))], [w, h, z] = bottom(a), nx = -Math.cos(a), nz = Math.sin(a), pt = Math.exp(-Math.pow((nx - 1) / 0.10, 2)); return V3(w + nx * (o + pt * 0.03 * k) * 1.0, h + hgt(a) * k + wob(a) * k, ZR + z + nz * o * 1.25); }, (u, v) => [u * 3, v * 0.6]), felt); hat.add(weldSeam(m, 120));
        const T = (h) => (h - 0.76) / 0.508, hw = (h) => 0.43 * Math.pow(Math.max(0, 1 - Math.pow(T(h), 1.9)), 0.75), hr = (h) => 0.43 * Math.pow(Math.max(0, 1 - Math.pow(T(h), 1.25)), 1.05), hz = (h) => 0.27 * Math.pow(Math.max(0, 1 - Math.pow(T(h), 1.8)), 0.8); // steep on the viewer's left, long slope on the right
        const cr = mesh(gridGeo(84, 32, (u, v) => { const a = u * PI * 2, h = mix(0.76, 1.268, Math.sin(v * PI / 2)), k = Math.cos(a), dent = 0.007 * Math.sin(a * 3 + h * 9) * sm01((1.12 - h) / 0.2); return V3(-k * ((k > 0 ? hw(h) : hr(h)) + dent) + 0.02, h, ZR + Math.sin(a) * (hz(h) + dent * 0.6)); }, (u, v) => [u * 2.4, v * 0.9]), felt); hat.add(weldSeam(cr, 84));
        [hat.children[0], hat.children[1]].forEach((o) => { o.geometry.computeBoundingSphere(); });
        hat.rotation.z = 27 * PI / 180; }
      const hatG = new THREE.Group(); hatG.add(hat);
      { // feather: outline from the close-up (880 px per unit, ring centre at 1040, 1184)
        const F = (X, Y) => [(X - 520) / 880 * 1.05, (490 - Y) / 880]; const red = clothMat(wafukuTexture(512, 256, (x) => { const rnd = seeded(2); x.fillStyle = '#b5322b'; x.fillRect(0, 0, 512, 256); for (let i = 0; i < 420; i++) { const a = rnd() * 512, b = rnd() * 256, up = b < 128 ? -1 : 1; x.strokeStyle = rnd() < 0.5 ? 'rgba(120,20,18,0.30)' : 'rgba(226,96,78,0.28)'; x.lineWidth = 1 + rnd() * 1.6; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 46, b + up * 34); x.stroke(); } }), 0.6);
        const f = new THREE.Group(), pts = [[75, 316], [120, 296], [180, 284], [232, 283], [252, 302], [271, 326], [262, 281], [320, 292], [372, 316], [402, 346], [421, 392], [423, 340], [456, 362], [492, 410], [516, 456], [525, 490], [500, 508], [466, 521], [400, 519], [349, 505], [390, 480], [340, 489], [290, 482], [240, 456], [201, 421], [246, 393], [206, 404], [170, 400], [120, 362]].map(([a, b]) => F(a, b));
        f.add(plate(pts, red, { depth: 0.010, bevel: 0.006 }), limb([[76, 316], [200, 334], [330, 388], [440, 446], [524, 492]].map(([a, b], i) => [...F(a, b), 0.011, 0.004 + i * 0.0026]), accMat('#a32a25', 0.5), { seg: 30, rad: 8 }));
        { const P = f.children[0].geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) - 0.35 * Math.pow(P.getX(i), 2)); f.children[0].geometry.computeVertexNormals(); const Q = f.children[1].geometry.attributes.position; for (let i = 0; i < Q.count; i++) Q.setZ(i, Q.getZ(i) - 0.35 * Math.pow(Q.getX(i), 2)); f.children[1].geometry.computeVertexNormals(); }
        at(f, (520 - 1040) / 880 / 0.95, (1184 - 492) / 880, 0.262, 0, -0.18, 0); f.name = 'pan_feather'; hatG.add(f); c.onUpdate((t) => { f.rotation.x = Math.sin(t * 1.9) * 0.035; }); }
      hatG.position.set(0, -0.85, 0.02); c.head(seatOnRing(hatG), 'head'); // in the ring's own tilted frame (old: upright, the ring's rear edge came through the brim)
      // ---- tail as in the photo: low curve to the viewer's left, bud-shaped tip ----
      const tail = new THREE.Group(); tail.name = 'pan_tail'; const T = (X, Y, z) => V3((X - 730) * q2 * 1.04, Y2(Y), z).sub(tailPivot.position);
      tail.add(limb([[0, 0, 0.02, 0.040], ...[[560, 640, -0.36], [450, 632, -0.42], [345, 612, -0.42], [275, 545, -0.40]].map(([X, Y, z]) => [...T(X, Y, z).toArray(), 0.040])], matYellow, { seg: 44, rad: 16 }));
      { const b = lathe([[0.001, -0.075], [0.055, -0.060], [0.088, -0.018], [0.094, 0.030], [0.074, 0.095], [0.040, 0.155], [0.014, 0.198], [0.001, 0.215]], matTailTip, 28); b.position.copy(T(236, 495, -0.39)); b.rotation.set(0, 0, 0.36); tail.add(b); } c.tail(tail);
      // ---- fairy and her trail of stardust: right of the ring, inside the picture of an upright phone (the old one was cut off there) ----
      const sky = new THREE.Group(), fy = fairy(), FS = 0.54, home = [1.17, 1.46, 0.34]; fy.userData.notBody = true; sky.name = 'pan_fairy';
      fy.scale.setScalar(FS); sky.add(fy);
      { const rnd = seeded(77), cv = new THREE.CatmullRomCurve3([[1.18, 1.46, 0.30], [1.24, 1.32, 0.28], [1.22, 1.16, 0.26], [1.06, 1.02, 0.28], [0.90, 0.88, 0.32], [0.84, 0.70, 0.36], [0.92, 0.54, 0.38], [1.06, 0.44, 0.36]].map((p) => V3(...p))), it = [];
        for (let i = 0; i < 420; i++) { const t = Math.pow(rnd(), 1.15), p = cv.getPoint(Math.min(0.999, t)), s = mix(0.036, 0.012, t) * Math.pow(rnd(), 1.3), a = rnd() * PI * 2; it.push([p.x + Math.cos(a) * s, p.y + Math.sin(a) * s, p.z + (rnd() - 0.5) * 0.06, 0.0030 + 0.009 * Math.pow(rnd(), 4), 0, rnd() * 6]); }
        [[1.23, 1.30, 0.30, 0.030], [1.10, 1.06, 0.30, 0.034], [0.86, 0.80, 0.36, 0.030], [0.98, 0.49, 0.38, 0.026], [0.93, 1.72, 0.34, 0.030], [1.42, 1.50, 0.30, 0.028]].forEach(([x, y, z, s]) => it.push([x, y, z, s, 1, rnd() * 6]));
        const gl = glitter(it, '#e3bb62'), halo = glitter([[0, 0.55, -0.16, 0.62, 0, 0]], '#6b5230'); sky.add(gl); fy.add(halo); // she is "a light" in the book
        c.onUpdate((t) => { gl.userData.time.value = t; halo.userData.time.value = t * 0.5; const side = (accEquipped.hand === 'net' || accEquipped.hand === 'balloons') && accessoryWins('hand') ? -1 : 1; // the insect net and the balloons are where she flies: she changes sides
          sky.scale.x = side; fy.position.set(home[0], home[1] + Math.sin(t * 1.7) * 0.022, home[2]); fy.rotation.set(0.10, -0.42, -0.10 + Math.sin(t * 1.3) * 0.04);
          const f = 0.42 + Math.sin(t * 13) * 0.26; fy.userData.wings.forEach((w, i) => { w.rotation.y = i ? f : -f; }); });
      }
      c.floor(sky);
    }
  });

  // ==================== 5. Giant panda ====================
  const plushGeo = (sdf, b, dims) => { const g = buildSDFMesh(sdf, b, dims, '#ffffff', '#ffffff', () => 1); if (!g.attributes.normal) g.computeVertexNormals(); return g; };
  // front z of an SDF at (x, y)
  const frontZ = (sdf, x, y, z0 = 0.6, z1 = -0.2) => { let z = z0; while (z > z1 && sdf(x, y, z) > 0) z -= 0.04; let lo = z, hi = z + 0.04; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (sdf(x, y, m) > 0) hi = m; else lo = m; } return hi; };
  // lay a flat piece (x, y in body space, z = height above the cloth) on an SDF front
  function layOn(o, sdf, off = 0) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + off + frontZ(sdf, P.getX(i), P.getY(i))); P.needsUpdate = true; o.geometry.computeVertexNormals(); return o; }
  // pointed bamboo leaf from a to b, slightly folded along the middle and arched
  function bambooLeaf(a, b, w, mat, { up = V3(0, 0, 1), arch = 0.18, fold = 0.22 } = {}) {
    const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length(); d.normalize(); const s = d.clone().cross(up).normalize(), n = s.clone().cross(d);
    const shape = (v) => w * Math.pow(Math.sin(Math.pow(clamp01(v), 0.72) * PI), 0.85);
    const g = new THREE.Group(), pt = (k, v, o) => A.clone().addScaledVector(d, v * L).addScaledVector(s, k * shape(v)).addScaledVector(n, o + arch * L * Math.sin(v * PI) - Math.abs(k) * shape(v) * -fold);
    g.add(mesh(gridGeo(10, 22, (u, v) => { const i = Math.round(u * 10), k = [-1, -0.99, -0.5, -0.05, 0.05, 0.5, 0.99, 1, 0.5, -0.5, -1][i]; return pt(k, v, i > 7 ? -0.008 : i === 3 || i === 4 ? 0.0 : 0.005); }, (u, v) => [u, v]), mat));
    return g;
  }
  LIST.push({
    id: 'ref_panda', armMax: 1.42, name: '자이언트 판다', icon: '🐼', group: 'special', speech: '아삭아삭~ 대나무 한 입 하실래요? 🎋',
    disposeOnUnequip: true, hideEars: true, arms: restArms({ z: -0.60, x: 0.0 }, { z: 0.60, x: 0.0 }),
    build(c) {
      // a1 = head close-up (2.7907 px per sheet px, ring centre 603, 670), a2 = body close-up (3.4286, origin 130, 440)
      const K = sheet({ r: 179, cy: 320, foot: 673 }), U = K.u, q1 = 1 / 2.7907 / U, q2 = 1 / 3.4286 / U, H = (X, Y) => [(X - 603) * q1, (670 - Y) * q1], X2 = (X) => (X - 603) * q2, Y2 = (Y) => K.y(440 + Y / 3.4286);
      const BLK = ['#0b0909', '#2f2a2a'], WHT = ['#c4beb5', '#f1eee8'], green = leather('#5d9738', { dark: '#2f6420', light: '#9ccb60', k: 0.26, rough: 0.42, bump: 0.002, seed: 5 }), greenL = leather('#79b344', { dark: '#4a8a2c', light: '#a9d672', k: 0.22, rough: 0.42, bump: 0.002, seed: 6 }), pale = accMat('#d3d59a', 0.6), padM = accMat('#6a5650', 0.62);
      // ---- suit: black shoulders and legs, white barrel, big paws ----
      const foot = (x, y, z) => { const X = Math.abs(x) - 0.196; let d = Math.pow(Math.pow(Math.abs(X / 0.138), 2.4) + Math.pow(Math.abs((y - 0.03) / 0.125), 2.4) + Math.pow(Math.abs((z - 0.085) / 0.170), 2.4), 1 / 2.4) * 0.14 - 0.14; [-1, 0, 1].forEach((k) => { d = smin(d, Math.hypot((X - k * 0.090) / 0.060, (y - 0.045) / 0.085, (z - 0.215 + 0.022 * Math.abs(k)) / 0.080) * 0.07 - 0.07, 0.008); }); return d; };
      const sdf = (x, y, z) => { const t = smin(torsoSdf(x, y, z) - 0.024, sdEllipsoid(x, y, z, 0, 0.47, 0.085, 0.350, 0.300, 0.255), 0.05); return smin(t, foot(x, y, z), 0.03); };
      const geo = plushGeo((x, y, z) => Math.max(sdf(x, y, z), -y - 0.002, y - 0.985), { min: [-0.46, -0.03, -0.28], max: [0.46, 1.02, 0.42] }, [40, 44, 32]);
      const white = (p) => p.y < 0.745 - 0.070 * Math.pow(p.x / 0.36, 2) && p.y > 0.222 + 0.135 * Math.pow(Math.abs(p.x) / 0.36, 1.3);
      const body = new THREE.Group(); body.name = 'panda_suit'; body.add(pelt(geo, { len: (p) => (p.y < 0.03 ? 0.006 : p.y < 0.3 && Math.abs(p.x) < 0.10 ? 0.012 : 0.028), comb: (p) => V3(-p.x * 0.4, -1, 0), colour: (p) => (white(p) ? WHT : BLK) }));
      const claws = [[365, 764], [423, 768], [490, 768], [711, 767], [781, 767], [838, 764]];
      claws.forEach(([X, Y]) => { const x = X2(X), y = Math.max(0.042, Y2(Y)); body.add(sphere(0.0175, padM, [x, y, frontZ(sdf, x, y) + 0.018], [0.95, 1.2, 0.7], 14, 10)); }); c.body(body);
      // ---- arms: sleeve, crease, mitten paw with pads on the palm ----
      const arms = armGroups(), dark = pelt; void dark;
      const pose = { L: { z: -0.60, x: 0 }, R: { z: 0.60, x: 0 } };
      ['L', 'R'].forEach((k) => {
        const g = arms[k], up = limb([[0, 0.045, 0, 0.112], [0, -0.06, 0, 0.126], [0, -0.17, 0, 0.141], [0, -0.215, 0, 0.140]], padM, { seg: 14, rad: 22 }).geometry, lo = limb([[0, -0.230, 0, 0.140], [0, -0.30, 0, 0.148], [0, -0.375, 0, 0.134]], padM, { seg: 14, rad: 22 }).geometry;
        [up, lo].forEach((q) => g.add(pelt(q, { len: 0.028, colour: () => BLK })));
        const inn = k === 'L' ? 1 : -1; // palm looks back and towards the body
        [[0.055, -0.40, 0.034, 0.030], [-0.015, -0.470, 0.016, 0.014], [0.040, -0.492, 0.017, 0.015], [0.090, -0.478, 0.015, 0.014]].forEach(([x, y, rx, ry]) => { const p = V3(inn * x, y, 0), sd = (z) => Math.hypot(p.x / 0.156, (p.y + 0.34) / 0.178, z / 0.156) - 1; let z = -0.3; while (z < 0 && sd(z) > 0) z += 0.003; const s = sphere(1, padM, [p.x, p.y, z - 0.012], [rx, ry, 0.014], 16, 10); s.rotation.x = 0.5; g.add(s); });
        g.name = `panda_arm_${k}`;
      });
      { // bamboo stalk in the viewer's-left paw, set in body space and carried by the arm
        const g = new THREE.Group(), inv = new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.L.x, 0, pose.L.z)).invert(); g.quaternion.copy(inv);
        const P = (X, Y, z) => V3(X2(X), Y2(Y), z).sub(leftArmPivot.position).toArray(), zz = (t) => mix(0.205, 0.395, t), S = (t, o = 0) => { const X = mix(198, 425, t), Y = mix(557, 320, t); return P(X, Y, zz(t) + o); };
        g.add(limb([[...S(0), 0.031], [...S(0.05), 0.029], [...S(0.30), 0.0275], [...S(0.37), 0.030], [...S(0.44), 0.0275], [...S(0.58), 0.028], [...S(0.635), 0.031], [...S(0.70), 0.028], [...S(0.9), 0.030], [...S(1), 0.033]], green, { seg: 50, rad: 20, caps: false }));
        const dir = V3(...S(1)).sub(V3(...S(0))).normalize(), Q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), dir);
        [[0.37, 0.030], [0.635, 0.031]].forEach(([t, r]) => { const o = mesh(new THREE.TorusGeometry(r, 0.0036, 8, 28), pale); o.position.set(...S(t)); o.quaternion.copy(Q); g.add(o); });
        [[1, 1], [0, -1]].forEach(([t, s]) => { const o = lathe([[0.001, -0.004], [0.017, -0.004], [0.022, 0.002], [0.031, 0.003], [0.034, 0]].map(([r, h]) => [r * (s > 0 ? 1 : 0.95), h]), pale, 28); pale.side = THREE.DoubleSide; o.position.set(...S(t)); o.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.clone().multiplyScalar(s)); g.add(o); });
        g.add(limb([[...S(0.66), 0.007], [...P(362, 402, 0.36), 0.006], [...P(395, 396, 0.385), 0.005]], green, { seg: 10, rad: 8 }));
        g.add(bambooLeaf(P(332, 384, 0.33), P(312, 268, 0.34), 0.026, green), bambooLeaf(P(388, 396, 0.385), P(542, 405, 0.43), 0.029, greenL), bambooLeaf(P(396, 402, 0.385), P(461, 503, 0.435), 0.027, green));
        fuse(g); g.name = 'panda_bamboo'; arms.L.add(g);
        // put away while the paws hold something else or are brought together, or it stabs the heart / pompom / ring
        c.onUpdate(() => { g.visible = leftArmPivot.rotation.x > -0.4 && !(propPompomL && propPompomL.visible); });
      }
      c.sleeves(arms);
      // ---- embroidered bamboo patch ----
      const patch = new THREE.Group(); patch.name = 'panda_patch'; const B = (p) => p.map(([X, Y]) => [X2(X), Y2(Y)]), felt = accMat('#c9b183', 0.95), thread = clothMat(wafukuTexture(128, 128, (x) => { x.fillStyle = '#56852f'; x.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 5) { x.fillStyle = y % 10 ? 'rgba(40,80,24,0.35)' : 'rgba(180,214,120,0.40)'; x.fillRect(0, y, 128, 2.4); } }, true), 0.6);
      const pc = (p, m, d, o, smooth = false) => patch.add(layOn(plate(B(p), m, { depth: d, bevel: 0.004, smooth }), sdf, o));
      pc([[676, 238], [698, 244], [716, 276], [732, 240], [750, 230], [778, 240], [797, 256], [780, 304], [812, 304], [827, 318], [812, 340], [810, 368], [782, 372], [757, 352], [742, 396], [722, 404], [690, 392], [680, 376], [694, 336], [660, 328], [641, 312], [650, 298], [676, 292], [664, 262]], felt, 0.012, 0.030, true);
      const T = (p, sm) => pc(p, thread, 0.008, 0.041, sm); T([[748, 244], [783, 256], [762, 316], [724, 303]]); T([[720, 314], [758, 326], [733, 388], [694, 374]]); T([[678, 250], [700, 268], [714, 300], [706, 316], [688, 298], [678, 274]], true); T([[658, 314], [676, 306], [704, 316], [706, 325], [680, 326]], true); T([[762, 322], [790, 310], [814, 312], [800, 328], [772, 336]], true); T([[760, 338], [782, 340], [800, 360], [778, 358]], true);
      fuse(patch); c.body(patch);
      // ---- black ears behind the ring, white fluffy trim around the face with ear covers ----
      const head = new THREE.Group(); head.name = 'panda_hood';
      [-1, 1].forEach((s) => {
        const e = (x, y, z) => { const d = Math.hypot(x / 0.215, y / 0.215, z / 0.125) * 0.125 - 0.125, h = Math.hypot((x - s * -0.02) / 0.115, (y + 0.03) / 0.115, (z - 0.13) / 0.085) * 0.09 - 0.09; return Math.max(d, -smin(h, h, 0.001)); };
        const g = blob(e, [0, 0, -0.04], padM, { nu: 48, nv: 32, max: 0.3 }).geometry, m = pelt(g, { len: (p) => (p.z > 0.02 && Math.hypot(p.x, p.y) < 0.10 ? 0.010 : 0.036), comb: (p) => V3(p.x, p.y, 0).normalize(), coord: (p) => [p.x, p.y * 2.6, p.z], colour: (p) => (p.z > 0.0 && Math.hypot(p.x, p.y) < 0.11 ? ['#060505', '#171414'] : BLK) });
        m.position.set(s * 0.585, 0.700, -0.085); m.rotation.y = s * 0.10; m.name = 'panda_ear'; head.add(m);
      });
      { // trim: a fur roll on the ring's face, closed under the chin with a small notch
        const R = 0.560, NA = 160, NB = 22, gap = (a) => 1 - 0.55 * Math.exp(-Math.pow((Math.abs(a) - PI) / 0.035, 2));
        const g = gridGeo(NA, NB, (u, v) => { const a = -PI + u * 2 * PI, b = -v * PI * 2, k = gap(a), rr = R + 0.004 * Math.sin(a * 9), x = Math.cos(b) * 0.085 * k, z = Math.sin(b) * 0.080 * k; return V3(Math.sin(a) * (rr + x), Math.cos(a) * (rr + x), 0.236 + z); });
        const I = g.index.array, M = pelt(g, { len: 0.036, comb: (p) => V3(p.x, p.y - 0.25, 0).normalize(), coord: (p, i) => [(i % (NA + 1)) / NA * PI * 2 * R, ((i / (NA + 1)) | 0) / NB * 0.85, 0], colour: () => WHT }); void I; head.add(M); // fluffier roll (was 0.019 long, 0.588 radius): it now reaches the face edge, no gap
        
        [-1, 1].forEach((s) => {
          const e = (x, y, z) => { const d = Math.hypot(x / 0.128, y / 0.140, z / 0.080) * 0.10 - 0.10, h = Math.hypot((x + s * 0.045) / 0.052, (y + 0.050) / 0.080, (z - 0.095) / 0.055) * 0.06 - 0.06; return Math.max(d, -h); };
          const m = pelt(blob(e, [0, 0, -0.02], padM, { nu: 44, nv: 28, max: 0.25 }).geometry, { len: 0.026, comb: (p) => V3(p.x, p.y + 0.02, 0).normalize(), coord: (p) => [p.x, p.y * 2.6, p.z], colour: () => WHT });
          m.position.set(s * 0.468, 0.392, 0.275); m.rotation.set(-0.05, s * 0.16, -s * 0.30); head.add(m);
        }); }
      c.head(head, 'mane');
      // the ears stand where every hat sits (they came through the animal hats and the straw brim)
      // and an animal hat has its muzzle where the top of the fur trim is, so only the lower half of the trim stays
      { const ears = head.children.filter((o) => o.name === 'panda_ear'), trim = head.children.filter((o) => o.name !== 'panda_ear');
        c.onUpdate(() => { const hat = !!accEquipped.head && accessoryWins('head'), wrap = wrapHatOn(); ears.forEach((o) => { o.visible = !hat; }); trim.forEach((o, i) => { if (i) o.visible = !wrap; else furCut(o, wrap ? 'hat' : '', (p, y0, y1) => y1 > 0.01); }); }); }
      // ---- bamboo sprig on the ring ----
      { const g = new THREE.Group(), P = (X, Y, z) => [...H(X, Y), z]; g.add(limb([[...P(760, 258, 0.222), 0.011], [...P(778, 232, 0.235), 0.010], [...P(792, 206, 0.238), 0.008], [...P(800, 188, 0.236), 0.005]], greenL, { seg: 14, rad: 10 }));
        g.add(bambooLeaf(P(788, 212, 0.240), P(754, 100, 0.262), 0.032, greenL), bambooLeaf(P(792, 222, 0.240), P(894, 170, 0.290), 0.030, greenL), bambooLeaf(P(780, 230, 0.236), P(870, 260, 0.268), 0.025, greenL)); fuse(g); g.name = 'panda_sprig'; c.head(g, 'head'); }
      // ---- round tail above the lion tail ----
      { const m = pelt(new THREE.SphereGeometry(0.082, 28, 20), { len: 0.026, colour: () => BLK }); m.position.set(0, 0.478, -0.252); m.name = 'panda_tail'; c.body(m); }
    }
  });

  // ==================== 6. Pinocchio ====================
  // pale turned wood with long grain; `along` = grain runs along v
  function grainMat(hex, line, { n = 70, rough = 0.62, w = 256, h = 512, alpha = 0.30, seed = 21 } = {}) {
    const rnd = seeded(seed);
    return clothMat(wafukuTexture(w, h, (ctx) => { ctx.fillStyle = hex; ctx.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const x = rnd() * w, a = (rnd() - 0.5) * 16; ctx.strokeStyle = line; ctx.globalAlpha = alpha * (0.25 + rnd() * 0.75); ctx.lineWidth = 0.7 + rnd() * 2.2; ctx.beginPath(); ctx.moveTo(x, -4); ctx.bezierCurveTo(x + a, h * 0.33, x - a, h * 0.66, x + a * 0.4, h + 4); ctx.stroke(); } }, true), rough);
  }
  // full rubbery bow: two solid cushions pinched at the knot, flat tails
  function puffBow(mat, dark, { reach = 0.25, hh = 0.125, d = 0.058, knot = [0.052, 0.072, 0.066] } = {}) {
    const g = new THREE.Group();
    [-1, 1].forEach((s) => {
      const sdf = (x, y, z) => { const t = clamp01(x / reach), h = mix(0.040, hh, sm01(t * 1.25)) * (1 + 0.05 * Math.sin(t * 5)), e = Math.pow(Math.pow(Math.abs((x - reach * 0.52) / (reach * 0.50)), 4.6) + Math.pow(Math.abs(y / h), 3.6) + Math.pow(Math.abs(z / (d * (0.55 + 0.45 * sm01(t * 1.8)))), 2.4), 1 / 2.8) - 1; const crease = 0.008 * Math.exp(-Math.pow((y - 0.35 * h) / 0.016, 2)) * Math.exp(-Math.pow((t - 0.25) / 0.28, 2)) + 0.008 * Math.exp(-Math.pow((y + 0.35 * h) / 0.016, 2)) * Math.exp(-Math.pow((t - 0.25) / 0.28, 2)); return e * 0.06 + (z > 0 ? crease : 0); };
      const m = blob(sdf, [reach * 0.5, 0, 0], mat, { nu: 64, nv: 40, max: 0.32 }); if (s < 0) { const P = m.geometry.attributes.position, I = m.geometry.index.array; for (let i = 0; i < P.count; i++) P.setX(i, -P.getX(i)); for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } m.geometry.computeVertexNormals(); weldSeam(m, 64); } g.add(m);
    });
    const [kx, ky, kz] = knot; g.add(blob((x, y, z) => (Math.pow(Math.pow(Math.abs(x / kx), 3.4) + Math.pow(Math.abs(y / ky), 3.4) + Math.pow(Math.abs(z / kz), 3), 1 / 3.3) - 1) * 0.05 + (z > 0 ? 0.0016 * Math.cos(x / kx * 9) : 0), [0, 0, 0.006], mat, { nu: 40, nv: 24, max: 0.15 })); void dark;
    return g;
  }
  LIST.push({
    id: 'ref_pinocchio', armMax: 1.55, name: '피노키오', icon: '🪵', group: 'special', speech: '저는 거짓말 안 해요! …어? 코가… 🪵',
    disposeOnUnequip: true, standLift: 0.012, arms: restArms({ z: -0.51, x: 0.0 }, { z: 0.51, x: 0.0 }),
    build(c) {
      // a1 = head close-up (548.4 px per unit, ring centre 583, 781); a2 = body close-up (673.7 px per unit, axis at X 579.5)
      const K = sheet({ r: 167, cy: 340, foot: 666 }), U = K.u, q1 = 1 / 2.7907 / U, q2 = 1 / 3.4286 / U, H = (X, Y) => [(X - 583) * q1, (781 - Y) * q1], X2 = (X) => (X - 579.5) * q2, Y2 = (Y) => K.y(470 + Y / 3.4286);
      const rub = (hex, dark, light, seed, o = {}) => leather(hex, Object.assign({ dark, light, k: 0.10, rough: 0.50, bump: 0.003, seed }, o));
      const yellow = rub('#dcb41f', '#a67c0c', '#f2d552', 3), red = rub('#bd2329', '#7c1015', '#d9484a', 4), white = rub('#ebe9e6', '#bdb8b2', '#ffffff', 5), black = rub('#24282a', '#0e1011', '#454b4d', 6, { rough: 0.45 }), blue = rub('#1e5bab', '#10386f', '#4484d2', 7, { rough: 0.42 }), brown = rub('#7d431f', '#43200d', '#a9683c', 8, { rough: 0.36, k: 0.2 }), brownD = rub('#4c2513', '#28110a', '#6d3b22', 9), wood = grainMat('#d3a970', '#8a5a2c'), woodD = accMat('#8d6135', 0.7), ink = accMat('#1b1614', 0.5);
      const bodyS = columnSdf({ pad: 0.010, k: 0.04, n: 2.3, a: profile([[0.30, 0.330], [0.55, 0.330], [0.80, 0.325], [0.95, 0.27], [1.04, 0.18]]), b: profile([[0.30, 0.255], [0.45, 0.272], [0.60, 0.258], [0.70, 0.232], [0.75, 0.206], [0.80, 0.148], [0.92, 0.110], [1.04, 0.10]]) }), S = surfaceOf(bodyS, 0.25, 1.06, 144, 40);
      const uvT = (g, ku, kv) => { const T = g.geometry.attributes.uv; for (let i = 0; i < T.count; i++) T.setXY(i, T.getX(i) * ku, T.getY(i) * kv); return g; };
      // ---- shirt, shorts, braces, waistcoat ----
      const top = new THREE.Group(); top.name = 'pino_clothes';
      top.add(uvT(weldSeam(drape(S, { aL: -PI, aR: PI, y0: 0.565, y1: 1.02, nu: 100, nv: 18, lift: (a, y) => -0.022 + 0.024 * sm01((y - 0.590) / 0.014), mat: yellow, ty0: 0, ty1: 1 }), 100), 3, 1.4));
      const HEM = Y2(516), WAIST = Y2(272), leg = (x, y, z) => { const X = Math.abs(x) - 0.178, r = 0.166 + 0.05 * clamp01((0.36 - y) / 0.4); return Math.max(Math.hypot(X, (z - 0.045) / 1.12) - r, y - 0.44); };
      const shortsSdf = (x, y, z) => Math.max(smin(Math.max(Math.min(torsoSdf(x, y, z, false) - 0.022, bodyS(x, y, z) - 0.010 + 0.05 * (1 - sm01((y - 0.36) / 0.13))), 0.285 - y - 0.10 * clamp01((Math.abs(x) - 0.02) / 0.05)), leg(x, y, z), 0.035), 0.017 - Math.abs(x) - Math.max(0, y - 0.285) * 0.7, HEM - y, y - WAIST);
      const sh = paintedSDF(shortsSdf, { min: [-0.40, HEM - 0.02, -0.26], max: [0.40, WAIST + 0.02, 0.38] }, [72, 48, 56], (ctx, side, G) => {
        PT.fill(ctx, G, '#bd2329'); const L = (p, w = 0.0032, h = 'rgba(105,10,14,0.65)') => PT.curve(ctx, p, w, h);
        if (side === 'front') { [-1, 1].forEach((s) => { L([[s * 0.330, 0.480], [s * 0.285, 0.505], [s * 0.255, 0.560], [s * 0.250, 0.600]]); }); L([[-0.17, 0.375], [-0.09, 0.352], [0, 0.336], [0.09, 0.352], [0.17, 0.375]], 0.006, 'rgba(120,14,18,0.35)'); }
        if (side === 'side') [0.030, 0.062].forEach((z) => PT.line(ctx, [[z, HEM - 0.02], [z, 0.40]], 0.013, 'rgba(232,130,126,0.75)', 'butt'));
      }, { zc: 0.045, px: 512, rough: 0.5, shade: () => 1 }); top.add(sh);
      const onS = (x, y, o) => S.p(S.at(x, y), y, o), strap = (s) => { const xc = 0.171, w = 0.046, yB = Y2(333), zz = (y) => 0.010 + 0.014 * sm01((0.62 - y) / 0.05); const m = frontPiece(S, { xL: s * xc - w, xR: s * xc + w, y0: (u) => yB + 0.036 * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(u * 2 - 1, 2)))), y1: 1.0, lift: (x, y) => zz(y), thick: 0.014, nu: 14, nv: 26, mat: red }); top.add(uvT(m, 0.3, 1.4)); const b = lathe([[0.001, 0.014], [0.020, 0.013], [0.033, 0.008], [0.037, 0.0], [0.035, -0.008]].reverse(), yellow, 28), h = new THREE.Group(); b.rotation.x = PI / 2; h.add(b); const y = Y2(293); pinTo(h, S, S.at(s * 0.182, y), y, 0.036); top.add(h); };
      // turned-up cuff: a clean round edge over the grid-cut hem
      [-1, 1].forEach((s) => { const r = 0.166 + 0.05 * clamp01((0.36 - HEM) / 0.4), o = mesh(new THREE.TorusGeometry(r - 0.001, 0.0105, 10, 56), red); o.rotation.x = PI / 2; o.scale.y = 1.12; o.position.set(s * 0.178, HEM + 0.006, 0.045); top.add(o); });
      strap(-1); strap(1);
      const VB = Y2(310), inner = (y) => mix(0.292, 0.196, sm01((y - VB) / 0.10)); // front edge of the waistcoat swings out at the bottom
      { const e = (y) => S.at(inner(y), y), low = (u) => VB + 0.030 * Math.pow(1 - clamp01(Math.min(u, 1 - u) / 0.045), 2) - 0.012 * Math.sin(u * PI); top.add(uvT(drape(S, { aL: (y) => e(y), aR: (y) => 2 * PI - e(y), y0: low, y1: 1.0, lift: (a, y) => 0.024 + 0.008 * sm01((0.62 - y) / 0.1), nu: 110, nv: 26, mat: black, ty0: 0, ty1: 1, hem: 0.022 }), 3, 1.4));
        [-1, 1].forEach((s) => top.add(tube(Array.from({ length: 12 }, (_, i) => { const y = mix(VB + 0.030, 0.98, i / 11); return S.p(s * S.at(inner(y) - 0.002, y), y, 0.021 + 0.008 * sm01((0.62 - y) / 0.1)); }), 0.0095, black, 36, 8))); }
      c.body(top);
      // ---- wooden legs with pin joints, brown shoes ----
      const legs = new THREE.Group(); legs.name = 'pino_legs';
      { const g = plushGeo((x, y, z) => Math.max(torsoSdf(x, y, z, false) - 0.006, 0.05 - y, y - 0.42), { min: [-0.36, 0.03, -0.22], max: [0.36, 0.44, 0.31] }, [44, 26, 32]), P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { const x = P.getX(i), s = Math.sign(x) || 1; uv[i * 2] = Math.atan2(x - s * 0.177, P.getZ(i) - 0.04) * 0.45 + 0.02; uv[i * 2 + 1] = P.getY(i) * 1.6; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.deleteAttribute('color'); legs.add(mesh(g, wood)); }
      [-1, 1].forEach((s) => { const g = new THREE.Group(); g.position.x = s * 0.177; const rL = 0.158; g.add((() => { const o = mesh(new THREE.TorusGeometry(rL - 0.003, 0.0028, 6, 50), woodD); at(o, 0, 0.225, 0.041, PI / 2); return o; })());
        [-1, 1].forEach((k) => { const j = lathe([[0.001, 0.010], [0.016, 0.009], [0.020, 0.004], [0.021, -0.006]].reverse(), wood, 20); at(j, k * (rL - 0.002), 0.225, 0.04, 0, 0, -k * PI / 2); g.add(j); const r = mesh(new THREE.TorusGeometry(0.022, 0.0026, 6, 24), woodD); at(r, k * (rL + 0.001), 0.225, 0.04, 0, PI / 2); g.add(r); });
        const foot = (x, y, z) => Math.max((Math.pow(Math.pow(Math.abs(x / 0.158), 2.5) + Math.pow(Math.abs(Math.max(0, y) / (0.176 - 0.18 * Math.max(0, z - 0.03))), 2.4) + Math.pow(Math.abs((z - 0.080) / 0.212), 2.5), 1 / 2.45) - 1) * 0.13, -y);
        g.add(blob(foot, [0, 0.05, 0.06], brown, { nu: 56, nv: 34, max: 0.42, uvOf: (u, v) => [u * 1.5, v] }));
        const sole = mesh(slab(0.163, 0.218, 0.026, 2.5), brownD); sole.position.set(0, -0.012, 0.080); g.add(sole);
        const topY = (x, z) => { let y = 0.3; while (y > 0 && foot(x, y, z) > 0) y -= 0.002; return y; };
        [[0.200, 0.066], [0.226, 0.074]].forEach(([z, w]) => g.add(limb([-1, -0.5, 0, 0.5, 1].map((k) => [k * w, topY(k * w, z - Math.abs(k) * 0.02) + (Math.abs(k) === 1 ? -0.004 : 0.004), z - Math.abs(k) * 0.02, 0.0072]), brown, { seg: 20, rad: 8 })));
        legs.add(g); }); fuse(legs); c.body(legs);
      // ---- arms: flared sleeve, wooden forearm, white three-finger glove ----
      const arms = armGroups();
      ['L', 'R'].forEach((k) => { const s = k === 'L' ? -1 : 1, g = arms[k];
        g.add(lathe([[0.150, -0.118], [0.163, -0.126], [0.170, -0.120], [0.164, -0.095], [0.146, -0.02], [0.128, 0.040], [0.080, 0.082], [0.001, 0.092]], yellow, 40));
        const w = lathe([[0.136, -0.265], [0.140, -0.20], [0.134, -0.13], [0.120, -0.06]], wood, 36); uvT(w, 3, 0.6); g.add(w);
        const j = lathe([[0.001, 0.010], [0.020, 0.009], [0.025, 0.002]].reverse(), wood, 20); at(j, s * 0.137, -0.150, 0, 0, 0, -s * PI / 2); g.add(j);
        const cuff = mesh(new THREE.TorusGeometry(0.139, 0.0235, 14, 44), white); at(cuff, 0, -0.262, 0, PI / 2); cuff.scale.z = 1.05; g.add(cuff);
        g.add(mitt(white, 0.009));
        [-0.056, 0, 0.056].forEach((z) => { const pts = [-0.300, -0.325, -0.355].map((y) => { const q = mittR(y, 0.009), x = q * Math.sqrt(1 - Math.pow(z / (q * 0.92), 2)); return [s * (x + 0.001), y, z, y === -0.325 ? 0.0085 : 0.004]; }); g.add(limb(pts, ink, { seg: 12, rad: 8 })); });
        fuse(g); g.name = `pino_arm_${k}`; });
      c.sleeves(arms);
      // ---- white collar and blue bow, lying on the shirt just below the chip ring ----
      // (the sheet lays them over the ring; the user wants the ring whole, so they follow the real body: ring bottom = y 0.79)
      const col = new THREE.Group(); col.name = 'pino_collar';
      const lk = [[0, 0.742], [0.60, 0.664], [0.68, 0.664], [1.22, 0.758], [1.60, 0.766], [2.10, 0.732], [2.60, 0.708], [PI, 0.700]], low = (a) => { let i = 0; while (i < lk.length - 2 && a > lk[i + 1][0]) i++; const [p, q] = [lk[i], lk[i + 1]]; return mix(p[1], q[1], clamp01((a - p[0]) / (q[0] - p[0]))); };
      [-1, 1].forEach((s) => { const A0 = 0.015, a = (u) => (s > 0 ? mix(A0, PI, u) : mix(-PI, -A0, u)); // front flap with its point, crescent at the back
        col.add(drape(S, { aL: a(0), aR: a(1), y0: (u) => low(Math.abs(a(u))), y1: 0.86, nu: 150, nv: 14, lift: 0.045, mat: white, ty0: 0, ty1: 1, hem: 0.016 })); });
      const bow = puffBow(blue, null, { reach: 0.252, hh: 0.126, d: 0.060 });
      [-1, 1].forEach((s) => { const P = [[560, 1172], [525, 1205], [464, 1243], [500, 1250], [522, 1262], [541, 1284], [562, 1235], [586, 1180]].map(([X, Y]) => [s * (X - 583) * q1, (1135 - Y) * q1]), m = plate(P, blue, { depth: 0.014, bevel: 0.012 }); m.position.z = -0.012; m.rotation.x = 0.10; bow.add(m); });
      fuse(bow); bow.scale.setScalar(0.68); pinTo(bow, S, 0, 0.690, 0.078); bow.name = 'pino_bow'; col.add(bow); c.body(col, 'neck');
      // ---- branch nose with twig and leaf, faint wood grain on the face ----
      const nose = new THREE.Group(), bark = clothMat(wafukuTexture(512, 512, (x) => { const r = seeded(6); x.fillStyle = '#a97c4f'; x.fillRect(0, 0, 512, 512); x.lineCap = 'round'; const knots = [[150, 330], [380, 180], [400, 430]]; for (let i = 0; i < 64; i++) { const X = i * 8 + r() * 6; x.strokeStyle = r() < 0.6 ? 'rgba(92,58,30,0.55)' : 'rgba(206,164,116,0.5)'; x.lineWidth = 1.2 + r() * 3; x.beginPath(); for (let y = -8; y <= 520; y += 10) { let q = X + Math.sin(y * 0.02 + i) * 3; knots.forEach(([a, b]) => { const dy = (y - b) / 52; q += Math.sign(X - a) * 24 * Math.exp(-dy * dy) * Math.exp(-Math.abs(X - a) / 34); }); if (y < 0) x.moveTo(q, y); else x.lineTo(q, y); } x.stroke(); } knots.forEach(([a, b]) => [18, 11, 5].forEach((k) => { x.strokeStyle = 'rgba(92,58,30,0.7)'; x.lineWidth = 2; x.beginPath(); x.ellipse(a, b, k * 0.75, k * 2.1, 0, 0, 7); x.stroke(); })); }, true), 0.75); nose.name = 'pino_nose';
      const RN = (v) => mix(0.086, 0.071, sm01(v * 3)) + 0.004 * Math.sin(v * 9 + 1) + 0.004 * sm01((v - 0.9) / 0.1), NP = (a, v, k = 1) => { const r = RN(v) * (1 + 0.030 * Math.sin(a * 5 + v * 2) + 0.018 * Math.sin(a * 11 - v * 5)) * k; return V3(Math.sin(a) * r, -0.074 + 0.050 * v + Math.cos(a) * r, 0.395 + 0.61 * v); };
      nose.add(weldSeam(mesh(gridGeo(48, 28, (u, v) => { const t = Math.min(1, v / 0.965), e = v > 0.965 ? 0.93 : 1; return NP(-u * PI * 2, t, e).add(V3(0, 0, v > 0.965 ? 0.006 : 0)); }, (u, v) => [u, v]), bark), 48));
      { const rings = clothMat(wafukuTexture(256, 256, (x) => { x.fillStyle = '#c69f70'; x.fillRect(0, 0, 256, 256); for (let k = 0; k < 7; k++) { x.strokeStyle = k > 5 ? '#7a5230' : 'rgba(128,86,48,0.75)'; x.lineWidth = k > 5 ? 9 : 4; x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * PI * 2, r = 12 + k * 18.4 + 2.4 * Math.sin(a * 5 + k); x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.stroke(); } }), 0.8);
        nose.add(mesh(gridGeo(48, 4, (u, v) => { const a = u * PI * 2, p = NP(a, 1, 0.94 * Math.max(0.001, v)); p.z += 0.006; return p; }, (u, v) => [0.5 + Math.sin(u * PI * 2) * v * 0.5, 0.5 + Math.cos(u * PI * 2) * v * 0.5]), rings)); }
      nose.add(limb([[0.012, 0.010, 0.835, 0.026], [0.026, 0.048, 0.862, 0.019], [0.038, 0.078, 0.888, 0.016]], bark, { seg: 12, rad: 14 }));
      { const lf = leather('#3f8a37', { dark: '#205a20', light: '#74b95a', k: 0.2, rough: 0.4, bump: 0.002, seed: 12 }); nose.add(limb([[0.036, 0.074, 0.884, 0.005], [0.048, 0.092, 0.892, 0.004]], lf, { seg: 6, rad: 8 }), bambooLeaf([0.042, 0.086, 0.890], [0.128, 0.176, 0.955], 0.040, lf, { up: V3(-0.25, 0.1, 1), arch: 0.10 })); }
      fuse(nose);
      { const gm = new THREE.MeshStandardMaterial({ map: wafukuTexture(512, 512, (x) => { const r = seeded(15); for (let i = 0; i < 90; i++) { const X = r() * 512, a = (r() - 0.5) * 30; x.strokeStyle = `rgba(150,104,44,${0.05 + r() * 0.15})`; x.lineWidth = 0.8 + r() * 2.2; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + a, 170, X - a, 340, X + a * 0.5, 512); x.stroke(); } }), transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 });
        const f = mesh(gridGeo(40, 26, (u, v) => { const a = u * PI * 2, r = v * 0.985, q = Math.sqrt(Math.max(0, 1 - r * r)); return V3(Math.sin(a) * r * 0.551, Math.cos(a) * r * 0.551, 0.10 + 0.3615 * q); }, (u, v) => [0.5 + Math.sin(u * PI * 2) * v * 0.5, 0.5 + Math.cos(u * PI * 2) * v * 0.5]), gm); f.receiveShadow = false; f.name = 'pino_grain'; f.userData.keep = true; nose.add(f); c.onUpdate(() => { f.visible = TEXTURE.mode === 'clay'; });
        // the same faint grain over the chip ring (a clear shell, the ring itself is untouched); only on the plain material
        const R = maneRing.geometry.clone(), P = R.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) * 0.95 + P.getZ(i) * 0.7 + 0.5; uv[i * 2 + 1] = P.getY(i) * 0.5 + 0.5; } R.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); R.clearGroups();
        const rm = gm.clone(); rm.map = gm.map.clone(); rm.map.needsUpdate = true; rm.map.wrapS = rm.map.wrapT = THREE.RepeatWrapping; rm.color = srgbColor('#9a6a34'); rm.opacity = 0.42;
        const g = mesh(R, rm); g.castShadow = false; g.position.set(0, 0, -0.02); g.rotation.x = -0.05; g.name = 'pino_ring_grain'; g.userData.keep = true; c.head(g); c.onUpdate(() => { g.visible = TEXTURE.mode === 'clay'; }); }
      c.head(nose, 'face');
      // ---- yellow hat with red band and feather ----
      const hat = new THREE.Group(); hat.name = 'pino_hat';
      { // the brim dips only in front of and behind the ring, never through it (old: from the middle on, so the ring's edges came through)
        const by = (a, r) => { const sx = Math.sin(a), cz = Math.cos(a); return 0.866 + 0.045 * r * r * sx * sx - (cz < 0 ? 0.120 : 0.035) * Math.pow(clamp01((Math.abs(cz) * bz(a) * r - 0.25) / 0.165), 1.4); }, bz = (a) => (Math.cos(a) > 0 ? 0.415 + 0.030 * Math.pow(Math.cos(a), 6) : 0.415), rows = [[0.50, 0.012], [0.80, 0.012], [0.93, 0.018], [0.99, 0.030], [1.018, 0.022], [1.012, 0.002], [0.93, -0.012], [0.80, -0.014], [0.50, -0.010]];
        const m = mesh(gridGeo(110, 8, (u, v) => { const a = u * PI * 2, [r, o] = rows[Math.round(v * 8)], up = 0.045 * sm01((r - 0.8) / 0.2) * sm01((0.1 - Math.cos(a)) / 0.8); return V3(Math.sin(a) * 0.352 * r, by(a, r) + o + up, 0.028 + Math.cos(a) * bz(a) * r); }, (u, v) => [u * 3, v * 0.5]), yellow); hat.add(weldSeam(m, 110));
        const C = (a, h, o = 0) => { const t = clamp01((h - 0.865) / 0.345), k = Math.pow(Math.max(0, 1 - Math.pow(t, 2.0)), 0.74); return V3(Math.sin(a) * (0.258 * k + o), h, 0.005 - 0.085 * t + Math.cos(a) * (0.275 * k + o)); };
        hat.add(uvT(weldSeam(mesh(gridGeo(72, 30, (u, v) => C(u * PI * 2, mix(0.79, 1.21, Math.sin(v * PI / 2)) + 0.075 * sm01((Math.cos(u * PI * 2) + 0.5) / 0.6) * (1 - Math.sin(v * PI / 2)))), yellow), 72), 2, 1));
        const br = [[0, -0.004], [0.0, 0.006], [0.12, 0.011], [0.88, 0.011], [1, 0.006], [1, -0.004]]; hat.add(uvT(weldSeam(mesh(gridGeo(72, 5, (u, v) => { const a = u * PI * 2, [t, o] = br[Math.round(v * 5)]; return C(a, 0.918 + 0.030 * Math.cos(a) + t * 0.056, o); }), red), 72), 3, 0.2));
        const F = [[710, 247], [694, 236], [685, 214], [683, 190], [700, 178], [690, 172], [704, 152], [720, 142], [734, 138], [738, 162], [727, 172], [739, 180], [738, 206], [728, 230], [718, 244]].map(([X, Y]) => [(X - 712) * q1, (246 - Y) * q1]), f = new THREE.Group(); f.add(plate(F, red, { depth: 0.012, bevel: 0.007 }), limb([[0, -0.02, 0.012, 0.007], [0.004, 0.07, 0.013, 0.005], [0.034, 0.18, 0.010, 0.003]], rub('#96191f', '#5c0c10', '#b93a3c', 13), { seg: 14, rad: 8 }));
        at(f, 0.232, 0.972, -0.10, -0.42, 0.25, 0); hat.add(f); }
      fuse(hat); at(hat, 0, -0.846, -0.018); c.head(seatOnRing(hat, { droop: 0.55 }), 'head');
    }
  });

  // ==================== 7. Mummy ====================
  // Strips of linen laid on a distance field: every vertex of the strip is projected on the surface, so a band hugs
  // the ring rim, the rear mane, the face or a leg without being fitted by hand.
  const linenMat = () => {
    const r = seeded(71), W = 256, H = 1024;
    const wrap = (y, h, f) => { f(y); if (y + h > H) f(y - H); if (y < 0) f(y + H); };
    const map = wafukuTexture(W, H, (c) => {
      c.fillStyle = '#c0b197'; c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 7) for (let x = 0; x < W; x += 7) { const o = ((x + y) / 7) % 2; c.fillStyle = o ? `rgba(238,229,210,${0.18 + r() * 0.30})` : `rgba(112,94,70,${0.14 + r() * 0.24})`; if (o) c.fillRect(x, y + 1, 7, 5); else c.fillRect(x + 1, y, 5, 7); }
      for (let i = 0; i < 1300; i++) { const x = r() * W, y = r() * H; c.fillStyle = r() < 0.5 ? 'rgba(236,228,210,0.30)' : 'rgba(104,88,66,0.24)'; if (r() < 0.5) c.fillRect(x, y, 2.4, 6 + r() * 14); else c.fillRect(x, y, 6 + r() * 16, 2.2); }
      for (let i = 0; i < 34; i++) { const x = r() * W, y = r() * H, q = 30 + r() * 90, k = r() < 0.6 ? '118,98,70' : '236,228,212', a = 0.04 + r() * 0.08; wrap(y - q, q * 2, (Y) => { const g = c.createRadialGradient(x, Y + q, 0, x, Y + q, q); g.addColorStop(0, `rgba(${k},${a})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(0, Y, W, q * 2); }); }
      for (let i = 0; i < 9; i++) { const x = 30 + r() * 196; c.strokeStyle = 'rgba(96,80,58,0.09)'; c.lineWidth = 3 + r() * 7; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + (r() - 0.5) * 50, H * 0.3, x + (r() - 0.5) * 50, H * 0.7, x, H); c.stroke(); }
      [0, 1].forEach((s) => { const g = c.createLinearGradient(s ? W : 0, 0, s ? W - 26 : 26, 0); g.addColorStop(0, 'rgba(82,66,48,0.64)'); g.addColorStop(0.35, 'rgba(110,92,70,0.20)'); g.addColorStop(1, 'rgba(96,78,54,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
    }, true);
    const bump = wafukuTexture(256, 256, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 256, 256); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const o = (i + j) % 2, v = 118 + r() * 60; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(i * 4 + (o ? 0 : 0.8), j * 4 + (o ? 0.8 : 0), o ? 4 : 2.4, o ? 2.4 : 4); } }, true); bump.encoding = THREE.LinearEncoding;
    return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.004, color: 0xffffff, roughness: 0.92, metalness: 0, envMapIntensity: 0.28, side: THREE.DoubleSide });
  };
  // point on the iso surface `off` outside the field, and its normal
  function onField(f, p, off, n) {
    const e = 0.004;
    for (let k = 0; k < 6; k++) {
      const d = f(p.x, p.y, p.z); n.set(f(p.x + e, p.y, p.z) - d, f(p.x, p.y + e, p.z) - d, f(p.x, p.y, p.z + e) - d); const l = n.length() || 1; n.multiplyScalar(1 / l);
      const s = (d - off) / Math.min(1.5, Math.max(0.6, l / e)); if (Math.abs(s) < 0.0004) break; p.addScaledVector(n, -s);
    }
    return p;
  }
  function bandage(f, pts, mat, { w = 0.055, lift = 0.008, closed = false, nv = 60, seed = 1, threads = 4, ends = false, ragged = 0.0011, tuck = 0, dive = 0 } = {}) {
    const g = new THREE.Group(), rnd = seeded(seed * 131 + 7), c = new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), closed, 'centripetal');
    const N = V3(), M = V3(), fr = [], ks = [-1, -1, -0.93, -0.5, 0, 0.5, 0.93, 1, 1], ph = rnd() * 9, LF = (j) => lift - tuck * sm01((j / nv - 0.90) / 0.10) - dive * sm01((0.08 - j / nv) / 0.08); let len = 0;
    for (let j = 0; j <= nv; j++) { const p = onField(f, c.getPointAt(j / nv), LF(j), N); if (j) len += p.distanceTo(fr[j - 1].p); fr.push({ p, n: N.clone(), l: len }); }
    fr.forEach((q, j) => { const a = fr[j ? j - 1 : closed ? nv - 1 : 0].p, b = fr[j < nv ? j + 1 : closed ? 1 : nv].p; q.t = b.clone().sub(a).normalize(); q.b = q.n.clone().cross(q.t).normalize(); });
    const rep = Math.max(1, Math.round(len / (w * 8))), wob = (j, s) => ragged * (Math.sin(j * 1.7 + s * 2 + ph) + Math.sin(j * 0.53 - s + ph * 2)) * (closed ? Math.sin(j / nv * PI) : 1);
    const edge = (j, k, o) => { const q = fr[j], p = q.p.clone().addScaledVector(q.b, k * w + Math.sign(k) * wob(j, k) * Math.min(1, Math.abs(k))); return onField(f, p, LF(j) + o, M); };
    const m = mesh(gridGeo(8, nv, (u, v) => { const i = Math.round(u * 8), j = Math.round(v * nv), k = ks[i]; return edge(j, k, i === 0 || i === 8 ? -lift - 0.003 : i === 1 || i === 7 ? -0.004 : 0.0015 * Math.sin(k * 5 + j * 0.35 + ph)); }, (u, v) => [0.5 + ks[Math.round(u * 8)] * 0.5, fr[Math.round(v * nv)].l / len * rep]), mat);
    if (closed) weldSeam2(m, nv, 9); g.add(m);
    // loose threads along the edges
    for (let i = 0; i < threads; i++) { const j = 2 + Math.floor(rnd() * (nv - 4)), s = rnd() < 0.5 ? -1 : 1, q = fr[j], p = edge(j, s, 0.001), L = 0.018 + rnd() * 0.030, t = (rnd() - 0.5) * 0.05; g.add(tube([p, p.clone().addScaledVector(q.b, s * L * 0.55).addScaledVector(q.t, t * 0.3).addScaledVector(q.n, 0.004), p.clone().addScaledVector(q.b, s * L * 0.8).addScaledVector(q.t, t).addScaledVector(q.n, 0.002 + rnd() * 0.010)], 0.0013, mat, 6, 4)); }
    if (ends) [ends !== 'last' ? 0 : null, ends !== 'first' ? nv : null].forEach((j) => { if (j === null) return; const q = fr[j], d = q.t.clone().multiplyScalar(j ? 1 : -1); for (let i = 0; i < 13; i++) { const k = -0.95 + 1.9 * i / 12, a = edge(j, k, 0), L = 0.010 + rnd() * 0.028; g.add(tube([a.clone().addScaledVector(d, -0.004), a.clone().addScaledVector(d, L * 0.6).addScaledVector(q.b, (rnd() - 0.5) * 0.008), a.clone().addScaledVector(d, L).addScaledVector(q.b, (rnd() - 0.5) * 0.016)], 0.0028, mat, 4, 4)); } });
    return g;
  }
  // smooth normals where a closed strip meets itself (rows 0 and nv)
  function weldSeam2(m, nv, W) { const N = m.geometry.attributes.normal, v = V3(); for (let i = 0; i < W; i++) { const a = i, b = nv * W + i; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
  // free hanging strip with a torn end. keys: [[x, y, z], [half width vector]]
  function tatter(keys, mat, seed = 3) {
    const g = new THREE.Group(), r = seeded(seed * 77 + 5), c = new THREE.CatmullRomCurve3(keys.map((k) => V3(...k[0])), false, 'centripetal'), w = new THREE.CatmullRomCurve3(keys.map((k) => V3(...k[1])), false, 'centripetal'), nv = 28, cut = Array.from({ length: 9 }, () => r() * 0.030), L = c.getLength();
    const P = (k, v, o) => { const p = c.getPoint(v), h = w.getPoint(v), t = c.getTangent(v), n = V3().crossVectors(h, t).normalize(); return p.addScaledVector(h, k * (1 + 0.05 * Math.sin(v * 17 + k))).addScaledVector(n, o + 0.004 * Math.sin(k * 3 + v * 9)); };
    [0.003, -0.003].forEach((o) => g.add(mesh(gridGeo(8, nv, (u, v) => { const i = Math.round(u * 8), j = Math.round(v * nv), p = P(u * 2 - 1, v, o); return j === nv ? p.addScaledVector(c.getTangent(1), cut[i]) : p; }, (u, v) => [u, v * L / (V3(...keys[0][1]).length() * 8)]), mat)));
    for (let i = 0; i < 10; i++) { const k = -0.95 + 1.9 * i / 9, a = P(k, 1, 0).addScaledVector(c.getTangent(1), cut[Math.round((k + 1) * 4)] - 0.004), d = c.getTangent(1), q = 0.012 + r() * 0.022; g.add(tube([a, a.clone().addScaledVector(d, q * 0.6).add(V3((r() - 0.5) * 0.01, 0, (r() - 0.5) * 0.01)), a.clone().addScaledVector(d, q).add(V3((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.02))], 0.0022, mat, 4, 4)); }
    return g;
  }
  // gold scarab holding the sun disc, centre of the body at the origin
  function scarab(mat, dark) {
    const g = new THREE.Group(), E = (a, b, d, y, k = 2.2) => (x, Y, z) => (Math.pow(Math.pow(Math.abs(x / a), k) + Math.pow(Math.abs((Y - y) / b), k) + Math.pow(Math.abs(z / d), 2), 1 / k) - 1) * 0.03;
    const w = E(0.0465, 0.058, 0.036, -0.012), wing = (x, y, z) => w(x, y, z) + (z > 0 ? 0.0035 * Math.exp(-Math.pow(x / 0.003, 2)) : 0);
    g.add(blob(wing, [0, -0.012, 0], mat, { nu: 56, nv: 30, max: 0.1 }), blob(E(0.043, 0.021, 0.033, 0.050, 2.6), [0, 0.050, 0], mat, { nu: 36, nv: 18, max: 0.1 }), blob(E(0.024, 0.014, 0.024, 0.076), [0, 0.076, 0], mat, { nu: 28, nv: 14, max: 0.1 }), sphere(0.027, mat, [0, 0.128, 0.004], [1, 1, 1], 28, 20));
    [-1, 1].forEach((s) => { g.add(limb([[s * 0.026, 0.066, -0.002, 0.0085], [s * 0.056, 0.076, 0, 0.0085], [s * 0.066, 0.098, 0.002, 0.0080], [s * 0.054, 0.122, 0.004, 0.0072], [s * 0.034, 0.134, 0.006, 0.0055]], mat, { seg: 20, rad: 10 }), limb([[s * 0.042, 0.030, -0.004, 0.0075], [s * 0.066, 0.030, -0.002, 0.0072], [s * 0.076, 0.012, 0, 0.0068], [s * 0.074, -0.010, 0.002, 0.0050]], mat, { seg: 18, rad: 10 }), limb([[s * 0.036, -0.042, -0.004, 0.0078], [s * 0.056, -0.046, -0.002, 0.0074], [s * 0.060, -0.066, 0, 0.0068], [s * 0.046, -0.088, 0.002, 0.0048]], mat, { seg: 18, rad: 10 })); });
    void dark; return fuse(g);
  }
  LIST.push({
    id: 'ref_mummy', armMax: 1.42, name: '미이라', icon: '🧻', group: 'halloween', speech: '으어어… 천 년 만에 일어났더니 배고파요… 🏺',
    disposeOnUnequip: true, arms: restArms({ z: -0.42, x: -1.48 }, { z: 0.42, x: -1.48 }),
    build(c) {
      const linen = linenMat(), under = linen, gold = metal("#a47c2e", 0.30), Y = (p) => 1.0405 - p / 714.9;
      const triUV = (g) => { const P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = 0.5 + 0.35 * Math.sin(P.getX(i) * 3.1 + P.getZ(i) * 2.3); uv[i * 2 + 1] = P.getY(i) * 2.2 + P.getZ(i) * 0.5; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.deleteAttribute('color'); return g; };
      // ---- torso and legs ----
      const col = columnSdf({ a: () => 0.334, b: (y) => 0.232 - 0.130 * sm01((y - 0.52) / 0.36), pad: 0.004, k: 0.03, n: 2.2 }), bodyF = (x, y, z) => Math.min(col(x, Math.max(y, 0.30), z), torsoSdf(x, y, z) - 0.004), body = new THREE.Group(); body.name = 'mummy_body';
      const hull = (x, y, z) => Math.max(smin(torsoSdf(x, y, z) - 0.004, Math.max(col(x, y, z), 0.285 + 0.10 * Math.min(1, Math.abs(x) / 0.4) - y), 0.03), 0.108 + 0.05 * sm01((0.06 - z) / 0.06) - y, y - 0.86);
      // under-wrap down to the feet: without it the bare ankle showed at the back between the last band and the heel
      const shin = (x, y, z) => Math.max(sdRoundCone(Math.abs(x), y, z, 0.170, 0.115, 0.040, 0.180, 0.37, 0.042, 0.150, 0.166) - 0.009, 0.088 - y, y - 0.30);
      body.add(mesh(triUV(plushGeo(shin, { min: [-0.38, 0.07, -0.16], max: [0.38, 0.32, 0.24] }, [46, 18, 26])), under));
      body.add(mesh(triUV(plushGeo(hull, { min: [-0.37, 0.09, -0.23], max: [0.37, 0.88, 0.32] }, [44, 50, 34])), under));
      const loop = (f, cx, y, tilt, r, o) => bandage(f, Array.from({ length: 16 }, (_, i) => { const a = i / 16 * PI * 2; return [cx + Math.sin(a) * r[0], y + tilt * Math.sin(a) + (o.nod || 0) * Math.cos(a), ZC + Math.cos(a) * r[1]]; }), linen, Object.assign({ closed: true }, o));
      const T = [0.36, 0.27];
      [[0.815, 0.01, 0.060, 0.003], [0.745, -0.075, 0.056, 0.006, 0.02], [0.655, -0.120, 0.060, 0.009], [0.650, 0.125, 0.060, 0.015], [0.550, -0.030, 0.050, 0.005], [0.425, -0.050, 0.056, 0.008, -0.02], [0.375, 0.050, 0.050, 0.012, 0.02], [0.478, 0.052, 0.062, 0.021]].forEach(([y, t, w, lift, nod], i) => body.add(loop(bodyF, 0, y, t, T, { w, lift: lift * 1.6, nod, seed: i + 3, nv: 84, threads: 6 })));
      [-1, 1].forEach((s) => {
        const legF = (x, y, z) => sdRoundCone(x, y, z, s * 0.170, 0.115, 0.040, s * 0.180, 0.37, 0.042, 0.150, 0.166), R = [0.17, 0.17];
        [[0.300, s * -0.030, 0.040, 0.008], [0.262, 0.035 * s, 0.042, 0.012], [0.196, -0.012, 0.040, 0.009]].forEach(([y, t, w, lift], i) => body.add(loop(legF, s * 0.176, y, t, R, { w, lift: lift * 1.4, seed: i * 2 + s + 21, nv: 56, threads: 4 })));
        // foot: wrapped mitten with two toe creases
        const fx = s * 0.176, foot = (x, y, z) => { const X = x - fx, e = (Math.pow(Math.pow(Math.abs(X / 0.158), 2.3) + Math.pow(Math.abs((y - 0.078) / 0.082), 2.3) + Math.pow(Math.abs((z - 0.062) / 0.188), 2.3), 1 / 2.3) - 1) * 0.10; const toe = z > 0.10 ? 0.014 * sm01((z - 0.12) / 0.06) * (Math.exp(-Math.pow((X - 0.042) / 0.008, 2)) + Math.exp(-Math.pow((X + 0.042) / 0.008, 2))) : 0; return Math.max(e + toe, -y); };
        const F = blob(foot, [fx, 0.07, 0.062], under, { nu: 84, nv: 40, max: 0.3, uvOf: (u, v) => [0.5 + 0.35 * Math.sin(u * 12), v * 1.2] }); body.add(F);
        const FT = (pts, o) => body.add(bandage((x, y, z) => { const X = x - fx; return (Math.pow(Math.pow(Math.abs(X / 0.158), 2.3) + Math.pow(Math.abs((y - 0.078) / 0.082), 2.3) + Math.pow(Math.abs((z - 0.062) / 0.188), 2.3), 1 / 2.3) - 1) * 0.10; }, pts.map(([x, y, z]) => [fx + s * x, y, z]), linen, Object.assign({ w: 0.036, threads: 2, nv: 44 }, o)));
        FT([[-0.17, 0.05, 0.06], [-0.13, 0.12, 0.14], [0, 0.155, 0.16], [0.10, 0.12, 0.18], [0.16, 0.05, 0.14]], { lift: 0.007, seed: 41 + s });
        FT([[0.17, 0.05, 0.02], [0.13, 0.13, 0.08], [0, 0.165, 0.10], [-0.09, 0.13, 0.17], [-0.13, 0.04, 0.20]], { lift: 0.011, seed: 45 + s });
        FT([[-0.16, 0.045, 0.10], [-0.14, 0.045, -0.06], [0, 0.045, -0.13], [0.14, 0.045, -0.06], [0.16, 0.045, 0.10]], { lift: 0.006, w: 0.034, seed: 48 + s });
      });
      // loose end trailing from the ankle over the pedestal
      body.add(tatter([[[0.335, 0.215, 0.04], [0, 0.030, 0.012]], [[0.368, 0.170, 0.05], [0.006, 0.026, 0.018]], [[0.392, 0.090, 0.06], [0.012, 0.012, 0.028]], [[0.430, 0.028, 0.07], [0.008, 0.004, 0.032]], [[0.500, 0.008, 0.08], [0.002, 0.001, 0.032]], [[0.570, 0.010, 0.085], [0, 0.001, 0.032]]], linen, 9));
      // cord and scarab
      { const S = surfaceOf(bodyF, 0.35, 0.95, 72, 20), rope = accMat('#bda686', 0.9), q = [[-0.175, 0.83], [-0.140, 0.768], [-0.085, 0.712], [-0.030, 0.672], [0, 0.660], [0.030, 0.672], [0.085, 0.712], [0.140, 0.768], [0.175, 0.83]].map(([x, y]) => S.p(S.at(x, y), y, 0.030)), cv = new THREE.CatmullRomCurve3(q);
        [0, PI].forEach((h) => { const P = []; for (let i = 0; i <= 90; i++) { const t = i / 90, p = cv.getPointAt(t), k = cv.getTangentAt(t), a = V3(0, 0, 1).cross(k).normalize(), b = k.clone().cross(a), f = t * 100 + h; P.push(p.addScaledVector(a, Math.cos(f) * 0.0062).addScaledVector(b, Math.sin(f) * 0.0062)); } body.add(tube(P, 0.0072, rope, 180, 6)); });
        const sc = scarab(gold); pinTo(sc, S, 0, Y(335), 0.040); sc.name = 'mummy_scarab'; body.add(sc); }
      fuse(body); c.body(body);
      // ---- arms: wrapped forearm, mitten with finger creases, bare thumb ----
      const arms = armGroups(), pose = new THREE.Quaternion(), hang = [];
      ['L', 'R'].forEach((k) => { const s = k === 'L' ? -1 : 1, g = arms[k], armF = (x, y, z) => sdRoundCone(x, y, z / 0.95, 0, -0.27, 0, 0, 0.0, 0, 0.143, 0.118);
        g.add(lathe([[0.146, -0.31], [0.1465, -0.24], [0.136, -0.13], [0.120, -0.03], [0.10, 0.045], [0.06, 0.085], [0.001, 0.095]], under, 36));
        [[-0.010, 0.030, 0.040, 0.006], [-0.075, -0.020, 0.036, 0.009], [-0.130, 0.018, 0.034, 0.006], [-0.180, -0.014, 0.034, 0.010], [-0.232, 0.012, 0.036, 0.007], [-0.285, -0.008, 0.032, 0.012]].forEach(([y, t, w, lift], i) => g.add(bandage(armF, Array.from({ length: 12 }, (_, j) => { const a = j / 12 * PI * 2; return [Math.sin(a) * 0.15, y + t * Math.sin(a + i), Math.cos(a) * 0.15]; }), linen, { closed: true, w, lift, nv: 48, threads: 3, seed: 60 + i * 2 + s })));
        g.add(mitt(under, 0.010, -0.20));
        const base = (x, y, z) => sdRoundCone(x, y, z / 0.92, 0, -0.300, 0, 0, -0.10, 0, 0.147, 0.126);
        [[0.075, 0.010, 0.034, 0.010], [0.120, -0.02, 0.036, 0.006]].forEach(([z, t, w, lift], i) => g.add(bandage(base, [[-0.16, -0.29, z * 0.3 + t], [-0.13, -0.42, z * 0.8 + t], [0, -0.475, z], [0.13, -0.42, z * 0.8 - t], [0.16, -0.29, z * 0.3 - t]], linen, { w, lift, nv: 40, threads: 3, seed: 80 + i + s * 3 })));
        fuse(g); g.name = `mummy_arm_${k}`;
        pose.setFromEuler(new THREE.Euler(-1.48, 0, s * 0.42)).invert(); const L = (x, y, z) => V3(x, y, z).applyQuaternion(pose).toArray(), a0 = V3(0, -0.262, 0).add(V3(...L(0, -0.140, 0)));
        const pt = (x, y, z) => a0.clone().add(V3(...L(x, y, z))).toArray(), hw = L(0.034, 0, 0.012);
        const h = tatter([[pt(s * 0.02, 0.03, 0), hw], [pt(s * 0.026, -0.05, 0.004), hw], [pt(s * 0.020, -0.12, 0.010), hw], [pt(s * 0.034, -0.21, 0.002), hw]], linen, 12 + s); fuse(h); h.name = 'mummy_hang'; g.add(h); hang.push(h); });
      c.sleeves(arms);
      c.onUpdate(() => { [[leftArmPivot, -1], [rightArmPivot, 1]].forEach(([p, s], i) => { hang[i].visible = armAt(p, { z: s * 0.42, x: -1.48 }); }); });
      // ---- ring and rear mane ----
      const ringF = (x, y, z) => { const a = 0.05, Z = z + 0.02, yy = y * Math.cos(a) - Z * Math.sin(a), zz = y * Math.sin(a) + Z * Math.cos(a); return chipRingSdf(x, yy, zz); }, rearF = (x, y, z) => smin(ringF(x, y, z), backManeSdf(x, y, z), 0.05);
      const wraps = new THREE.Group(); wraps.name = 'mummy_wraps';
      const H = (X, Q) => [(X - 589) / 571, (572 - Q) / 571], B = (X, Q) => [(488 - X) / 499, (500 - Q) / 499];
      const over = (inn, out, back) => { const a = H(...inn), b = H(...out), l = Math.hypot(...b), e = [b[0] / l, b[1] / l]; return [[...a, 0.22], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.22], [e[0] * 0.80, e[1] * 0.80, 0.22], [e[0] * 0.87, e[1] * 0.87, 0.14], [e[0] * 0.87, e[1] * 0.87, -0.02], [e[0] * 0.87, e[1] * 0.87, -0.18], [e[0] * 0.80, e[1] * 0.80, -0.27], ...back.map(([X, Q, z]) => [...B(X, Q), z])]; };
      wraps.add(bandage(rearF, over([478, 275], [385, 125], [[610, 185, -0.27], [500, 205, -0.36], [400, 225, -0.40], [300, 290, -0.42], [215, 385, -0.36], [195, 420, -0.29]]), linen, { tuck: 0.03, w: 0.066, lift: 0.009, nv: 96, threads: 9, seed: 101 }));
      wraps.add(bandage(rearF, over([890, 480], [1048, 405], [[200, 415, -0.27], [235, 475, -0.42], [320, 545, -0.56], [420, 600, -0.64], [530, 632, -0.64], [650, 652, -0.56], [745, 640, -0.42]]), linen, { w: 0.062, lift: 0.010, nv: 110, threads: 10, seed: 102 }));
      wraps.add(bandage(rearF, over([885, 690], [1045, 765], [[215, 610, -0.27], [235, 660, -0.40], [330, 680, -0.55], [450, 672, -0.64], [560, 635, -0.66], [680, 560, -0.58], [770, 460, -0.40], [800, 405, -0.30]]), linen, { tuck: 0.045, w: 0.062, lift: 0.017, nv: 110, threads: 10, seed: 103 }));
      wraps.add(bandage(rearF, over([290, 690], [133, 765], [[765, 640, -0.27], [735, 640, -0.36]]), linen, { w: 0.062, lift: 0.012, nv: 76, threads: 7, seed: 104 }));
      { const y0 = -0.40, z0 = -0.575; wraps.add(tatter([[[-0.262, y0 + 0.05, z0 - 0.035], [0.056, 0, -0.006]], [[-0.268, y0 - 0.06, z0 - 0.028], [0.056, 0, -0.004]], [[-0.272, y0 - 0.20, z0 - 0.022], [0.055, 0.002, 0.004]], [[-0.284, y0 - 0.37, z0 - 0.02], [0.056, 0, 0]]], linen, 21)); }
      fuse(wraps); c.head(wraps);
      // ---- face: hood of strips with an oval opening ----
      const hood = new THREE.Group(); hood.name = 'mummy_hood'; const F = (list, o) => hood.add(bandage((x, y, z) => smin(faceSdf(x, y, z), ringF(x, y, z), 0.05), list.map(([X, Q]) => { const [x, y] = H(X, Q), q = Math.max(0.02, 1 - (x * x + y * y) / 0.3025); return [x, y, Math.max(0.21, 0.10 + 0.36 * Math.sqrt(q))]; }), linen, Object.assign({ nv: 56, threads: 4 }, o)));
      F([[325, 470], [385, 405], [445, 350], [500, 310]], { w: 0.052, lift: 0.006, seed: 111 });
      F([[680, 330], [745, 375], [800, 425], [850, 500]], { w: 0.085, lift: 0.006, seed: 112 });
      F([[304, 480], [298, 570], [314, 668], [364, 762], [452, 836], [540, 872], [640, 876]], { w: 0.048, lift: 0.004, seed: 113, nv: 70 });
      F([[870, 480], [878, 570], [862, 668], [812, 762], [724, 836], [636, 868], [540, 862]], { w: 0.046, lift: 0.011, seed: 114, nv: 70 });
      F([[318, 520], [326, 610], [350, 690], [400, 768], [500, 826], [600, 850], [700, 852]], { w: 0.040, lift: 0.017, seed: 118, nv: 60 });
      F([[326, 540], [334, 650], [376, 748], [470, 806], [590, 830], [706, 806], [796, 748], [842, 650], [856, 540]], { w: 0.050, lift: 0.024, seed: 115, nv: 70 });
      F([[296, 560], [350, 503], [440, 470], [590, 452], [740, 460], [828, 493], [884, 555]], { w: 0.062, lift: 0.019, seed: 116, nv: 70, threads: 8 });
      hood.add(bandage((x, y, z) => smin(faceSdf(x, y, z), ringF(x, y, z), 0.05), [H(682, 815), H(706, 872), H(730, 925), H(750, 962)].map((p) => [...p, 0.22]), linen, { w: 0.058, lift: 0.007, nv: 20, threads: 4, seed: 117, ends: 'last' }));
      fuse(hood); c.head(hood, 'face');
      // ---- tail with separate turns of linen ----
      const tl = new THREE.Group(); tl.name = 'mummy_tail';
      { const st = skinOf(mesh(tailStem.geometry.clone(), matYellow)), tp = mesh(tailTip.geometry.clone(), matTailTip); tp.position.copy(tailTip.position); tp.rotation.copy(tailTip.rotation); tp.scale.copy(tailTip.scale); st.userData.keep = tp.userData.keep = true; tl.add(st, tp);
        const tf = (x, y, z) => { let d = 9; for (let i = 0; i <= 24; i++) d = Math.min(d, Math.hypot(x, y - TP[i].y, z - TP[i].z)); return d - 0.043; }, TP = Array.from({ length: 25 }, (_, i) => tailCurve.getPointAt(i / 24));
        [[0.20, 0.030], [0.38, 0.026], [0.56, 0.027], [0.74, 0.026]].forEach(([t, w], i) => { const p = tailCurve.getPointAt(t), d = tailCurve.getTangentAt(t), a = V3(1, 0, 0), b = d.clone().cross(a); tl.add(bandage(tf, Array.from({ length: 10 }, (_, j) => { const q = j / 10 * PI * 2; return p.clone().addScaledVector(a, Math.cos(q) * 0.05).addScaledVector(b, Math.sin(q) * 0.05).addScaledVector(d, Math.sin(q + i) * 0.008).toArray(); }), linen, { closed: true, w, lift: 0.007, nv: 26, threads: 1, seed: 120 + i, ragged: 0.002 })); }); }
      fuse(tl); c.tail(tl);
    }
  });

  // ==================== 8. Nutcracker ====================
  // two-ply gold rope through 3D points
  function rope(pts, r, mat, { pitch = 5.2, seg = 160, rad = 7 } = {}) {
    const g = new THREE.Group(), c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V3(...p))), false, 'centripetal'), turns = c.getLength() / (r * pitch * 2);
    [0, 1, 2].forEach((h) => { const P = []; for (let i = 0; i <= seg; i++) { const t = i / seg, T = c.getTangentAt(t), a = V3(0.1, 0.3, 1).cross(T).normalize(), b = T.clone().cross(a), f = t * turns * PI * 2 + h * PI * 2 / 3; P.push(c.getPointAt(t).addScaledVector(a, Math.cos(f) * r * 0.52).addScaledVector(b, Math.sin(f) * r * 0.52)); } g.add(tube(P, r * 0.56, mat, seg, rad)); });
    return g;
  }
  // white hair: long fine strands drawn along v
  function hairMat() {
    const r = seeded(19), draw = (c, base, lo, hi) => { c.fillStyle = base; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 620; i++) { const x = r() * 256, a = (r() - 0.5) * 16, y = r() * 300 - 120, l = 200 + r() * 420; c.strokeStyle = r() < 0.5 ? lo : hi; c.globalAlpha = 0.10 + r() * 0.30; c.lineWidth = 0.7 + r() * 1.7; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + a, y + l * 0.33, x - a, y + l * 0.66, x + a * 0.6, y + l); c.stroke(); } c.globalAlpha = 1; };
    const map = wafukuTexture(256, 512, (c) => draw(c, '#dbd9d9', '#a3a1a5', '#ffffff'), true), bump = wafukuTexture(256, 512, (c) => draw(c, '#808080', '#303030', '#e0e0e0'), true); bump.encoding = THREE.LinearEncoding;
    return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.006, color: 0xffffff, roughness: 0.8, metalness: 0, envMapIntensity: 0.32, side: THREE.DoubleSide });
  }
  // lock of hair: a bundle of tapering strands that meet in one point, with a few loose hair cards on top
  function hairLock(keys, mat, n, seed, cards) {
    const g = new THREE.Group(), rnd = seeded(seed * 57 + 11), K = 10, c = new THREE.CatmullRomCurve3(keys.map((k) => V3(k[0], k[1], k[2])), false, 'centripetal'), m = keys.length - 1, R = (t) => { const i = Math.min(m - 1, Math.floor(t * m)); return mix(keys[i][3], keys[i + 1][3], t * m - i) * 1.30; }, L = c.getLength();
    const frame = (t) => { const T = c.getTangent(t), x = V3(0, 0, 1).addScaledVector(T, -T.z).normalize(); return [T, x, T.clone().cross(x)]; };
    const strand = (q, k, w, end) => { const o = limb(Array.from({ length: 9 }, (_, i) => { const t = i / 8 * end, [, x, y] = frame(t), r = R(t), a = q + t * 0.7; return [...c.getPoint(t).addScaledVector(x, Math.cos(a) * r * k * 0.8).addScaledVector(y, Math.sin(a) * r * k).toArray(), Math.max(0.0025, r * w * (1 - 0.92 * Math.pow(i / 8, 2.6)))]; }), mat, { seg: 18, rad: 6, lin: true }), U = o.geometry.attributes.uv, u0 = rnd(); for (let i = 0; i < U.count; i++) U.setXY(i, u0 + U.getX(i) * 0.5, U.getY(i) * L * 1.1); return o; };
    g.add(strand(0, 0, 0.80, 0.97)); for (let i = 0; i < K; i++) g.add(strand((i + rnd() * 0.5) / K * PI * 2, 0.66 + rnd() * 0.14, 0.40 + rnd() * 0.10, 0.86 + rnd() * 0.14));
    for (let i = 0; i < n; i++) { const t = (i + rnd()) / n * 0.7, [T, x, y] = frame(t), a = (rnd() - 0.5) * PI * 1.2, N = x.multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); cards.push({ p: c.getPoint(t).addScaledVector(N, R(t) * 1.02), n: N, d: T, len: Math.min(L * (0.96 - t), 0.10 + rnd() * 0.08), w: 0.012 + rnd() * 0.012, rise: -R(t) * 0.5, arch: 0.12, curl: (rnd() - 0.5) * 0.02, c0: '#cfced0', c1: '#f6f5f4', tone: 1 }); }
    return g;
  }
  const walnutTex = (hex, dark, light, seed) => leather(hex, { dark, light, k: 0.24, rough: 0.72, bump: 0.03, grain: 1900, seed });
  // whole walnut: seam round the long axis, wandering ridges
  function walnut(mat, seed = 1) {
    const w = (a, b) => Math.sin(a * 8 + seed + 1.3 * Math.sin(b * 4 + seed)) * 0.5 + Math.sin(a * 17 + 1.5 * Math.sin(b * 6 - seed) + seed * 2) * 0.45 + Math.sin(b * 9 + 3 * Math.sin(a * 5)) * 0.25;
    return blob((x, y, z) => { const l = Math.hypot(x, y, z) || 1, a = Math.atan2(z, y), b = Math.asin(Math.max(-1, Math.min(1, x / l))); return l - (0.092 + 0.012 * Math.pow(Math.abs(x) / l, 4)) - 0.0034 * w(a, b) * Math.cos(b) - 0.0055 * Math.exp(-Math.pow(z / 0.0065, 2)); }, [0, 0, 0], mat, { nu: 104, nv: 40, max: 0.16, uvOf: (u, v) => [u * 1.6, v] });
  }
  function kernel(mat, seed = 1, s = 1) { // two lobed, brain-like half of a nut
    return blob((x, y, z) => { x /= s; y /= s; z /= s; const l = Math.hypot(x / 0.074, y / 0.042, z / 0.054), a = Math.atan2(z, x), w = Math.sin(a * 6 + seed + y * 60) * 0.5 + Math.sin(a * 11 + x * 70 - seed) * 0.4 + Math.sin(z * 120 + x * 60 + seed) * 0.4; return ((l - 1) * 0.046 - 0.0062 * w + 0.016 * Math.exp(-Math.pow(x / 0.007, 2)) * (y > 0 ? 1 : 0)) * s; }, [0, 0, 0], mat, { nu: 72, nv: 34, max: 0.14, uvOf: (u, v) => [u, v] });
  }
  LIST.push({
    id: 'ref_nutcracker', armMax: 1.42, name: '호두까기 인형', icon: '🥜', group: 'special', speech: '차렷! 호두는 제가 깨 드리겠습니다! 🥜',
    disposeOnUnequip: true, standLift: 0.012, arms: restArms({ z: -0.50, x: 0.0 }, { z: 0.50, x: 0.0 }),
    build(c) {
      // a1 = head close-up (533.7 px per unit, ring centre 594, 863); a2 = body close-up (591 px per unit, axis at X 593.5; its body is
      // taller than ours, so heights are fitted between the ring rim and the floor)
      const H = (X, Q) => [(X - 594) / 533.7, (863 - Q) / 533.7], X2 = (X) => (X - 593.5) / 591, Y2 = (Q) => 0.9457 - Q / 835;
      const lea = (hex, dark, light, seed, o = {}) => leather(hex, Object.assign({ dark, light, k: 0.12, rough: 0.46, bump: 0.004, seed }, o));
      const red = lea('#a5141f', '#5f0710', '#cb3540', 3, { bump: 0.0012 }), black = lea('#232628', '#0c0e0f', '#484d50', 4, { rough: 0.42, bump: 0.003 }), boot = lea('#141516', '#050505', '#34373a', 5, { rough: 0.28, bump: 0.0005 }), white = lea('#e9e7e5', '#c4c0bc', '#ffffff', 6, { rough: 0.6 }), plume = lea('#b81e2b', '#7c0d17', '#dc4a55', 7, { rough: 0.55 }), brown = lea('#5a3524', '#2f190f', '#7f5139', 8);
      const gold = lea('#b48f50', '#7a5a26', '#e8cf96', 9, { k: 0.3, rough: 0.36, bump: 0.004, extra: { metalness: 0.55, envMapIntensity: 0.85 } }), goldS = metal('#b8934f', 0.30);
      const uvT = (g, ku, kv) => { const T = g.geometry.attributes.uv; for (let i = 0; i < T.count; i++) T.setXY(i, T.getX(i) * ku, T.getY(i) * kv); return g; };
      const S = surfaceOf(columnSdf({ pad: 0.010, k: 0.03, n: 2.3, a: profile([[0.32, 0.385], [0.47, 0.362], [0.55, 0.350], [0.80, 0.346], [0.96, 0.26]]), b: profile([[0.32, 0.300], [0.47, 0.276], [0.60, 0.260], [0.80, 0.215], [0.96, 0.15]]) }), 0.28, 1.0, 144, 44);
      // ---- trousers, boots ----
      const legs = new THREE.Group(); legs.name = 'nut_legs';
      { const g = plushGeo((x, y, z) => Math.max(torsoSdf(x, y, z, false) - 0.0055, 0.196 - 0.085 * sm01((0.030 - Math.abs(x)) / 0.012) - y, y - 0.54), { min: [-0.37, 0.09, -0.22], max: [0.37, 0.56, 0.31] }, [44, 30, 34]), P = g.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = P.getX(i) * 0.7 + P.getZ(i) * 0.4 + 0.5; uv[i * 2 + 1] = P.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.deleteAttribute('color'); legs.add(mesh(g, white)); }
      [-1, 1].forEach((s) => { const g = new THREE.Group(); g.position.x = s * 0.176;
        g.add(lathe([[0.162, 0.02], [0.162, 0.10], [0.163, 0.20], [0.160, 0.206]], boot, 48)); g.children[0].position.z = 0.041;
        const b = lathe([[0.158, 0.186], [0.168, 0.186], [0.1725, 0.192], [0.1725, 0.221], [0.168, 0.227], [0.150, 0.227]], gold, 56); uvT(b, 5, 0.3); b.position.z = 0.041; g.add(b);
        const foot = (x, y, z) => Math.max((Math.pow(Math.pow(Math.abs(x / 0.160), 2.4) + Math.pow(Math.abs(Math.max(0, y) / 0.142), 2.4) + Math.pow(Math.abs((z - 0.078) / 0.212), 2.4), 1 / 2.4) - 1) * 0.12, -y); g.add(blob(foot, [0, 0.05, 0.07], boot, { nu: 60, nv: 34, max: 0.42 }));
        const so = mesh(slab(0.166, 0.220, 0.026, 2.4), boot); so.position.set(0, -0.012, 0.078); g.add(so);
        const st = tube([[s * 0.170, 0.222, 0.046], [s * 0.171, 0.30, 0.046], [s * 0.162, 0.38, 0.046]], 0.0095, gold, 12, 8); g.add(st); legs.add(g); });
      fuse(legs); c.body(legs);
      // ---- coat: two halves with a front and a back vent, gold braid along every edge ----
      const coat = new THREE.Group(); coat.name = 'nut_coat';
      const HEM = Y2(497), AP = Y2(402), fw = (y) => 0.004 + 0.092 * Math.pow(clamp01((AP - y) / (AP - HEM)), 0.9), bw = (y) => 0.001 + 0.092 * Math.pow(clamp01((0.468 - y) / (0.468 - HEM)), 0.62);
      const sweep = (y) => S.at(fw(y), y), rear = (y) => PI - (PI - Math.abs(S.at(bw(y), y, true)));
      [-1, 1].forEach((s) => coat.add(uvT(drape(S, { aL: (y) => (s > 0 ? sweep(y) : -rear(y)), aR: (y) => (s > 0 ? rear(y) : -sweep(y)), y0: HEM, y1: 0.93, lift: (a, y) => 0.006 + 0.006 * sm01((0.46 - y) / 0.1), nu: 72, nv: 34, mat: red, ty0: 0.2, ty1: 1.1, hem: 0.016 }), 3, 1.6)));
      const off = 0.012, edge = []; for (let i = 0; i <= 12; i++) { const y = mix(AP + 0.004, HEM + 0.006, i / 12); edge.push([sweep(y), y]); } for (let i = 1; i <= 30; i++) edge.push([mix(sweep(HEM), rear(HEM), i / 31), HEM + 0.004]); for (let i = 0; i <= 12; i++) { const y = mix(HEM + 0.006, 0.470, i / 12); edge.push([rear(y), y]); }
      [-1, 1].forEach((s) => coat.add(uvT(tube(edge.map(([a, y]) => S.p(s * a, y, off)), 0.0115, gold, 150, 8), 24, 0.3)));
      // belt and buckle
      { const y0 = Y2(383), y1 = Y2(317); coat.add(uvT(weldSeam(drape(S, { aL: -PI, aR: PI, y0, y1, lift: 0.019, nu: 110, nv: 5, mat: black, ty0: 0, ty1: 1, hem: 0.018 }), 110), 6, 2), tube(Array.from({ length: 48 }, (_, i) => S.p(i / 48 * PI * 2, y1, 0.016)), 0.0055, black, 120, 6, true), tube(Array.from({ length: 48 }, (_, i) => S.p(i / 48 * PI * 2, y0 + 0.004, 0.016)), 0.0055, black, 120, 6, true));
        const b = new THREE.Group(); b.add(plate(roundRect(0.087, 0.054, 0.016), goldS, { depth: 0.012, bevel: 0.006, hole: roundRect(0.062, 0.030, 0.010) }), limb([[-0.072, 0, 0.004, 0.007], [-0.03, 0, 0.012, 0.007], [-0.004, 0, 0.010, 0.006]], goldS, { seg: 10, rad: 10 })); pinTo(b, S, S.at(X2(593), (y0 + y1) / 2), (y0 + y1) / 2, 0.030); coat.add(b); }
      // placket and three rows of frogging
      [-1, 1].forEach((s) => coat.add(uvT(tube(Array.from({ length: 10 }, (_, i) => { const y = mix(Y2(318), 0.86, i / 9); return S.p(S.at(s * 0.0165, y), y, 0.010); }), 0.0125, gold, 30, 8), 5, 0.3)));
      [[Y2(178), 0.232], [Y2(233), 0.222], [Y2(287), 0.208]].forEach(([y, w]) => {
        [-1, 1].forEach((k) => coat.add(uvT(tube(Array.from({ length: 21 }, (_, i) => { const x = mix(-w + 0.012, w - 0.012, i / 20), Y = y + k * 0.0085 - 0.006 * Math.cos(x / w * PI / 2); return S.p(S.at(x, Y), Y, 0.013 + 0.009 * Math.exp(-Math.pow(x / 0.05, 2))); }), 0.0072, gold, 50, 7), 10, 0.3)));
        [-1, 1].forEach((s) => { const g = new THREE.Group(); [[0, 1], [s, 0], [0, -1]].forEach(([a, b]) => { const t = mesh(new THREE.TorusGeometry(0.0135, 0.0058, 7, 18), gold); t.position.set(a * 0.020, b * 0.023, 0); g.add(t); }); g.add(sphere(0.0125, goldS, [0, 0, 0.006], [1, 1, 0.8], 14, 10)); pinTo(g, S, S.at(s * w, y), y, 0.014); coat.add(g); });
      });
      fuse(coat); c.body(coat);
      // ---- sabre on the left hip, in front of the hand ----
      { const g = new THREE.Group(), P = (X, Q, z) => V3(X2(X), Y2(Q), z); g.name = 'nut_sabre';
        g.add(limb([[...P(826, 440, 0.315).toArray(), 0.026], [...P(848, 520, 0.262).toArray(), 0.027], [...P(880, 605, 0.170).toArray(), 0.025], [...P(900, 640, 0.115).toArray(), 0.021]], boot, { seg: 26, rad: 16, flat: 0.7 }));
        g.add(limb([[...P(870, 582, 0.198).toArray(), 0.0275], [...P(890, 622, 0.145).toArray(), 0.0265], [...P(909, 655, 0.090).toArray(), 0.010]], goldS, { seg: 16, rad: 16, flat: 0.75 }));
        g.add(limb([[...P(814, 415, 0.322).toArray(), 0.030], [...P(828, 456, 0.308).toArray(), 0.031]], goldS, { seg: 6, rad: 18, flat: 0.8, caps: false }));
        const a = P(772, 302, 0.318), b = P(806, 402, 0.324), n = 9; for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, 0.10 + 0.86 * i / (n - 1)), t = mesh(new THREE.TorusGeometry(0.0125, 0.0085, 8, 18), brown); t.position.copy(p); t.quaternion.setFromUnitVectors(V3(0, 0, 1), b.clone().sub(a).normalize()); g.add(t); }
        g.add(sphere(0.030, goldS, a.toArray(), [1, 1, 1], 24, 18), tube([a.clone(), P(752, 330, 0.330), P(748, 375, 0.338), P(768, 415, 0.338), P(800, 420, 0.330)], 0.0085, goldS, 40, 10));
        const gd = plate(Array.from({ length: 30 }, (_, i) => { const q = i / 30 * PI * 2; return [Math.cos(q) * 0.062, Math.sin(q) * 0.030]; }), goldS, { depth: 0.006, bevel: 0.005 }); gd.position.copy(P(808, 410, 0.324)); gd.quaternion.setFromUnitVectors(V3(0, 0, 1), b.clone().sub(a).normalize()); g.add(gd);
        fuse(g); c.body(g, 'hand'); }
      // ---- arms: sleeve with braided cuff, epaulette, white glove ----
      const arms = armGroups();
      ['L', 'R'].forEach((k) => { const s = k === 'L' ? -1 : 1, g = arms[k];
        g.add(uvT(lathe([[0.140, -0.296], [0.154, -0.302], [0.159, -0.296], [0.156, -0.22], [0.146, -0.12], [0.130, -0.03], [0.116, 0.045], [0.07, 0.088], [0.001, 0.098]], red, 44), 2.4, 1));
        const tr = mesh(new THREE.TorusGeometry(0.1535, 0.0105, 8, 48), gold); at(tr, 0, -0.205, 0, PI / 2); uvT(tr, 8, 0.4); g.add(tr); g.add(sphere(0.0165, goldS, [s * 0.158, -0.254, 0], [0.7, 1, 1], 16, 12));
        g.add(mitt(white, 0.009));
        const e = new THREE.Group(), pad = (q) => [Math.sign(Math.cos(q)) * Math.pow(Math.abs(Math.cos(q)), 0.8) * 0.108, Math.sign(Math.sin(q)) * Math.pow(Math.abs(Math.sin(q)), 0.8) * 0.142];
        e.add(blob((x, y, z) => (Math.pow(Math.pow(Math.abs(x / 0.112), 2.6) + Math.pow(Math.abs(y / 0.026), 2.4) + Math.pow(Math.abs(z / 0.146), 2.6), 1 / 2.5) - 1) * 0.024, [0, 0, 0], goldS, { nu: 52, nv: 26, max: 0.25 }), tube(Array.from({ length: 40 }, (_, i) => { const [x, z] = pad(i / 40 * PI * 2); return [x * 1.01, -0.010, z * 1.01]; }), 0.0105, gold, 90, 8, true));
        for (let i = 0; i < 34; i++) { const q = i / 34 * PI * 2, [x, z] = pad(q); if (s * x < -0.085) continue; e.add(limb([[x * 0.95, -0.012, z * 0.95, 0.0105], [x * 1.00, -0.055, z * 1.00, 0.0106], [x * 1.05, -0.108, z * 1.03, 0.0122]], gold, { seg: 5, rad: 8 })); }
        const f = new THREE.Group(); f.rotation.z = -s * 0.50; e.position.set(s * 0.112, 0.050, 0.0); f.add(e); g.add(f); fuse(g); g.name = `nut_arm_${k}`; });
      c.sleeves(arms);
      // ---- white side whiskers and beard ----
      const hair = new THREE.Group(), fur = furMaterial(0.86), core = hairMat(), cards = []; hair.name = 'nut_hair';
      { const L = (list, n, seed) => hair.add(hairLock(list, core, furCount(Math.round(n / 5)), seed, cards));
        [-1, 1].forEach((s) => { const q = (X, Q, z, r) => { const [x, y] = H(X, Q); return [s * x, y, z, r]; };
          L([q(862, 756, 0.235, 0.030), q(884, 800, 0.262, 0.056), q(918, 842, 0.266, 0.052), q(956, 862, 0.250, 0.028), q(988, 855, 0.240, 0.006)], 46, 3 + s);
          L([q(866, 820, 0.262, 0.040), q(880, 890, 0.285, 0.062), q(912, 950, 0.280, 0.056), q(945, 992, 0.262, 0.034), q(955, 1042, 0.245, 0.006)], 56, 5 + s);
          L([q(872, 930, 0.275, 0.045), q(890, 985, 0.285, 0.052), q(925, 1000, 0.268, 0.034), q(968, 985, 0.245, 0.006)], 34, 13 + s);
          L([q(855, 930, 0.285, 0.040), q(846, 1000, 0.300, 0.060), q(862, 1056, 0.285, 0.052), q(884, 1092, 0.262, 0.030), q(872, 1126, 0.245, 0.006)], 52, 7 + s);
          L([q(826, 1010, 0.295, 0.036), q(812, 1052, 0.300, 0.044), q(826, 1092, 0.275, 0.028), q(842, 1120, 0.250, 0.006)], 30, 9 + s); });
        const B = (x0, x1, y1, r, seed, n = 46) => L([[x0 * 0.80, -0.455, 0.300, r * 0.7], [x0, -0.54, 0.370, r * 1.25], [mix(x0, x1, 0.5), mix(-0.54, y1, 0.5), 0.425, r * 1.2], [mix(x0, x1, 0.85), mix(-0.54, y1, 0.8), 0.425, r * 0.75], [x1, y1, 0.400, 0.006]], n, seed);
        B(-0.150, -0.228, -0.690, 0.046, 31); B(0.150, 0.224, -0.680, 0.046, 32); B(-0.085, -0.118, -0.850, 0.056, 33, 54); B(0.085, 0.108, -0.850, 0.056, 34, 54); B(0, 0.002, -0.925, 0.066, 35, 70); B(-0.115, -0.180, -0.775, 0.046, 36); B(0.115, 0.170, -0.785, 0.046, 37); }
      fuse(hair); hair.add(furMesh(cards, fur, { nu: 2, nv: 5 })); c.head(hair, 'face');
      // ---- moustache ----
      { const g = new THREE.Group(); g.name = 'nut_moustache'; const fz = (x, y) => 0.10 + 0.36 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) / 0.3025));
        [-1, 1].forEach((s) => g.add(limb([[594, 948, 15], [606, 951, 23], [622, 956, 29], [642, 964, 32], [664, 972, 31], [686, 979, 28], [706, 981, 23], [724, 977, 18], [738, 966, 14], [743, 952, 11], [737, 942, 9], [727, 944, 7], [724, 952, 5]].map(([X, Q, r]) => { const [x, y] = H(X, Q + 6); return [s * x, y, fz(x, y) + 0.020 + r / 1500, r / 533.7]; }), black, { seg: 70, rad: 20, flat: 0.85, lin: true }))); fuse(g); c.head(g, 'face');
        // the photo's small mouth under the moustache: only while the real mouth is hidden behind it, or there would be two
        const mo = new THREE.Group(); mo.name = 'nut_mouth'; [-1, 1].forEach((s) => mo.add(tube([[594, 1006], [600, 1020], [612, 1024], [626, 1018], [632, 1004]].map(([X, Q]) => { const [x, y] = H(X, Q); return [s * x, y, fz(x, y) + 0.004]; }), 0.0082, black, 24, 8))); fuse(mo); c.head(mo, 'face'); c.onUpdate(() => { mo.visible = !MOUTH_SETS.smile.visible && !MOUTH_SETS.open.visible; }); }
      // ---- shako ----
      const hat = new THREE.Group(); hat.name = 'nut_shako';
      { const TOP = 1.235, BOT = 0.50, R = (y) => mix(0.337, 0.397, Math.pow(clamp01((y - BOT) / (TOP - BOT)), 1.15)), CZ = (y) => mix(0.176, 0.132, clamp01((y - BOT) / (TOP - BOT))), C = (a, y, o = 0) => V3(Math.sin(a) * (R(y) + o), y + 0.022 * Math.cos(a) * -1 * clamp01((y - 0.9) / 0.3), CZ(y) + Math.cos(a) * (R(y) + o));
        const rows = []; for (let i = 0; i <= 14; i++) rows.push([mix(BOT, TOP - 0.022, i / 14), 0]); rows.push([TOP - 0.008, -0.005], [TOP, -0.020]);
        hat.add(uvT(weldSeam(mesh(gridGeo(96, rows.length - 1, (u, v) => { const [y, o] = rows[Math.round(v * (rows.length - 1))]; return C(u * PI * 2, y, o); }), black), 96), 3, 1.6));
        hat.add(mesh(gridGeo(72, 6, (u, v) => { const a = u * PI * 2, k = 1 - v; const p = C(a, TOP, -0.020), o = V3(0, TOP + 0.012, CZ(TOP)); return p.lerp(o, 1 - Math.max(0.001, k)); }), black));
        // visor
        hat.add(uvT(mesh(gridGeo(48, 8, (u, v) => { const a = (u * 2 - 1) * 1.16, i = Math.round(v * 8), t = [0, 0.3, 0.6, 0.85, 1, 1, 0.85, 0.5, 0][i], under = i > 4 ? -0.016 : 0, w = 0.155 * Math.pow(Math.cos(a / 1.16 * PI / 2), 0.55) * t, y = 0.556 - 0.085 * Math.pow(t, 1.3) * Math.pow(Math.cos(a / 1.16 * PI / 2), 0.7); return V3(Math.sin(a) * (0.335 + w * 0.9), y + under + (i === 4 || i === 5 ? (i === 4 ? -0.005 : 0.005) : 0), 0.176 + Math.cos(a) * (0.335 + w)); }, (u, v) => [u, v * 0.4]), black), 1, 1));
        const band = [[0.566, 0.004], [0.568, 0.013], [0.650, 0.013], [0.654, 0.004]]; hat.add(uvT(mesh(gridGeo(72, 3, (u, v) => { const a = (u * 2 - 1) * 1.42, [y, o] = band[Math.round(v * 3)]; return C(a, y, o); }), gold), 3, 0.2));
        [-1, 1].forEach((s) => { const p = C(s * 1.36, 0.608, 0.018); hat.add(sphere(0.032, goldS, p.toArray(), [0.8, 1, 1], 22, 16));
          const q = C(s * 1.56, 1.085, 0.026); hat.add(sphere(0.036, goldS, q.toArray(), [0.85, 1, 1], 22, 16));
          const t = tassel(0.150, 0.042, gold, goldS, { cap: 0.10 }); t.position.set(q.x + s * 0.012, q.y - 0.110, q.z); hat.add(t, sphere(0.022, goldS, [q.x + s * 0.012, q.y - 0.105, q.z], [1, 1, 1], 18, 12), tube([[q.x, q.y - 0.02, q.z], [q.x + s * 0.012, q.y - 0.10, q.z]], 0.006, goldS, 6, 6)); });
        hat.add(rope(Array.from({ length: 21 }, (_, i) => { const k = i / 10 - 1, a = k * 1.50; return C(a, 0.715 + 0.355 * Math.pow(Math.abs(k), 2.1), 0.017); }), 0.0205, gold, { seg: 200 }));
        // eight-pointed star, ridged points
        { const pos = [], idx = [], N = 16; pos.push(0, 0, 0.034); for (let i = 0; i < N; i++) { const a = i / N * PI * 2, r = i % 2 ? 0.066 : i % 4 ? 0.118 : 0.140; pos.push(Math.sin(a) * r, Math.cos(a) * r, i % 2 ? 0.002 : 0.006); } for (let i = 0; i < N; i++) idx.push(0, 1 + (i + 1) % N, 1 + i); const n0 = pos.length / 3; for (let i = 0; i < N; i++) pos.push(pos[(1 + i) * 3], pos[(1 + i) * 3 + 1], -0.02); for (let i = 0; i < N; i++) { const a = 1 + i, b = 1 + (i + 1) % N, d = n0 + i, e = n0 + (i + 1) % N; idx.push(a, b, d, b, e, d); }
          let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2).map((_, i) => g.attributes.position.array[Math.floor(i / 2) * 3 + i % 2] * 2 + 0.5), 2));
          const st = new THREE.Group(); st.add(mesh(g, gold), lathe([[0.052, 0.018], [0.053, 0.030], [0.048, 0.034], [0.044, 0.032], [0.040, 0.044], [0.024, 0.057], [0.001, 0.062]], goldS, 32)); st.children[1].rotation.x = PI / 2; const p = C(0, 0.893, 0.010); st.position.copy(p); st.rotation.x = 0.07; hat.add(st); }
        const co = lathe([[0.058, 0], [0.060, 0.012], [0.054, 0.018], [0.047, 0.016], [0.043, 0.028], [0.026, 0.044], [0.001, 0.050]], goldS, 34); co.rotation.x = PI / 2 + 0.07; co.position.copy(C(0, 1.112, 0.004)); hat.add(co);
        // plume: pairs of overlapping barbs on a curved quill
        const A = (X, Q) => [(X - 537) / 802, 1.563 - Q / 802], Z = (y) => C(0, 1.112).z + 0.030 - 0.60 * Math.pow(Math.max(0, y - 1.17), 2), leaf = (x0, y0, x1, y1, w, dz) => { const m = blob((x, y, z) => { const t = clamp01(y), k = w * Math.pow(Math.max(0.001, Math.sin(Math.pow(t, 0.75) * PI)), 0.48); return Math.max((Math.hypot(x / Math.max(0.002, k), z / 0.015) - 1) * Math.min(k, 0.015), -y, y - 1); }, [0, 0.5, 0], plume, { nu: 28, nv: 30, max: 0.62 }); const L = Math.hypot(x1 - x0, y1 - y0), P = m.geometry.attributes.position, a = Math.atan2(x1 - x0, y1 - y0); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) * L, z = P.getZ(i), X = x0 + x * Math.cos(a) + y * Math.sin(a), Yy = y0 - x * Math.sin(a) + y * Math.cos(a); P.setXYZ(i, X, Yy, Z(Yy) + z + dz); } m.geometry.computeVertexNormals(); return m; };
        hat.add(leaf(...A(537, 250), ...A(537, 74), 0.047, 0));
        [[262, 594, 116, 0.030, 0.004], [300, 607, 172, 0.034, 0.008], [326, 604, 240, 0.034, 0.012]].forEach(([y0, X, Q, w, dz]) => [-1, 1].forEach((s) => hat.add(leaf(...A(537 + s * 4, y0), ...A(537 + s * (X - 537), Q), w, dz))));
        hat.add(limb([325, 270, 200, 130, 92].map((Q, i) => { const [x, y] = A(537, Q); return [x, y, Z(y) + 0.019 - i * 0.0005, 0.0066 - i * 0.0010]; }), plume, { seg: 20, rad: 8 })); }
      // worn over the top of the ring: the sides stand on it, front and back reach 5 cm down its faces (old: on the forehead, half of it inside the chip)
      fuse(hat); hat.scale.setScalar(0.8); at(hat, 0, -0.045 - 0.8 * 0.50, -0.8 * 0.165); c.head(seatOnRing(hat), 'head');
      // ---- walnuts on the pedestal ----
      { const f = new THREE.Group(), nut = walnutTex('#94643c', '#54321a', '#c08c5c', 21), dark = walnutTex('#7d5438', '#432919', '#a1744f', 22), ker = walnutTex('#a8733f', '#6d431f', '#d3a06a', 23); f.name = 'nut_walnuts';
        [[0.50, 0.52, nut, 1, 0.9, 1.1], [0.64, 0.27, nut, 4, -0.5, 0.2], [-0.50, 0.16, dark, 7, 0.15, 0.1]].forEach(([x, z, m, seed, ry, rz]) => { const w = walnut(m, seed); at(w, x, 0.094, z, 0.3, ry, rz); f.add(w); });
        const half = new THREE.Group(), O = (u, v, k) => { const a = u * PI * 2, b = v * PI / 2, w = 1 + 0.035 * Math.sin(a * 7 + 2 * Math.sin(b * 5)) * Math.sin(b); return V3(Math.cos(a) * Math.sin(b) * (0.112 + 0.012 * Math.pow(Math.abs(Math.cos(a)), 8)) * k * w, -Math.cos(b) * 0.082 * k, Math.sin(a) * Math.sin(b) * 0.090 * k * w); };
        half.add(mesh(gridGeo(56, 16, (u, v) => O(u, v, 1), (u, v) => [u * 2, v]), nut), mesh(gridGeo(56, 12, (u, v) => O(u, v, 0.88), (u, v) => [u * 2, v]), ker), mesh(gridGeo(56, 1, (u, v) => O(u, 1, v ? 1 : 0.88), (u, v) => [u * 2, v * 0.1]), nut)); const kn = kernel(ker, 3, 1.15); kn.position.y = 0.010; half.add(kn); at(half, -0.62, 0.080, 0.42, 0.18, 0.35, -0.10); f.add(half);
        const k2 = kernel(ker, 5, 0.86), k3 = kernel(ker, 8, 0.62); at(k2, -0.50, 0.036, 0.60, 0.1, 0.4, 0); at(k3, -0.405, 0.032, 0.56, 0.6, 1.4, 0.3); f.add(k2, k3); fuse(f); c.floor(f); }
    }
  });

  // shared modelling helpers, also used by halloween-costumes.js
  LIST.kit = { PI, ZC, GOLD, clamp01, sm01, mix, profile, restArms, seeded, columnSdf, surfaceOf, clothMat, metal, gridGeo, mesh, weldSeam, tube, sphere, lathe, pinTo, armGroups, fuse, blob, limb, at, add, leather, plate, roundRect, armAt, skinOf, onField, bandage };
  return LIST;
})();
