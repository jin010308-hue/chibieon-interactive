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
  function stitch(ctx, paths, map, w, { gold = '#cf9a50', edge = 'rgba(96,14,16,0.55)', light = '#ecc887' } = {}) {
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
  function fillArt(ctx, paths, map, hex, { shade = null, edge = null, w = 0.002 } = {}) {
    ctx.beginPath();
    paths.forEach((p) => { p.forEach((q, i) => { const [x, y] = map(q); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); });
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = w * 2; ctx.lineJoin = 'round'; ctx.stroke(); }
    ctx.fillStyle = hex; ctx.fill('evenodd');
    if (shade) { ctx.save(); ctx.clip('evenodd'); shade(ctx); ctx.restore(); }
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

  // ==================== 1. Qipao ====================
  LIST.push({
    id: 'ref_qipao', name: '치파오', icon: '🏮', group: 'season', speech: '치파오 입었어요~ 복 많이 받으세요! 🏮',
    disposeOnUnequip: true, standLift: 0.028, arms: restArms({ z: -0.60, x: 0.04 }, { z: 0.60, x: 0.04 }),
    build(c) {
      const K = sheet({ r: 175, cy: 315, foot: 671, lift: 0.028 }), RED = '#97202a', DEEP = '#7c0f1b';
      const HEM = K.y(631), SLIT = K.y(588), OPEN = 0.165;
      const sdf = columnSdf({ a: profile([[0.10, 0.352], [0.30, 0.366], [0.45, 0.362], [0.66, 0.338], [0.90, 0.318]]), b: profile([[0.10, 0.268], [0.45, 0.272], [0.72, 0.232], [0.92, 0.186]]) });
      const S = surfaceOf(sdf, HEM - 0.02, 0.94), gold = metal(), group = new THREE.Group(), trim = new THREE.Group();
      const F = ([dx, dy]) => { const y = K.dy(dy); return [S.at(K.x(dx), y), y]; };
      const Bk = ([dx, dy]) => { const y = K.dy(dy); return [S.at(-K.x(dx), y, true), y]; }; // seen from behind: photo right = character's left
      const T0 = HEM - 0.02, T1 = 0.94;
      const map = bodyTexture(T0, T1, 2800, (ctx, G) => {
        PT.fill(ctx, G, RED);
        const g = ctx.createLinearGradient(0, 0.95, 0, HEM); g.addColorStop(0, 'rgba(120,10,24,0.32)'); g.addColorStop(0.35, 'rgba(120,10,24,0)'); g.addColorStop(1, 'rgba(110,8,20,0.22)'); PT.fill(ctx, G, g);
        const gold1 = 'rgba(226,170,92,0.34)';
        [[42, 192, 20, 12, 260], [43, 218, 18, 9, 220], [44, 279, 11, 7, 240], [41, 286, 18, 13, 200], [52, 296, 12, 7, 120]].forEach(([x, y, rx, ry, n], i) => { const [a, yy] = F([x, y]); stipple(ctx, a, yy, K.x(rx) * 3, K.x(ry), n, gold1, 0.0016, 11 + i); });
        ctx.save(); ctx.scale(1, 1);
        const LW = 0.0066;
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
        PT.fill(ctx, G, '#941f29');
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
    id: 'ref_hanfu', name: '한푸', icon: '🪷', group: 'season', speech: '한푸를 입고 산책 나왔어요~ 🪷',
    disposeOnUnequip: true, standLift: 0.034, arms: restArms({ z: -1.20, x: 0.0 }, { z: 1.20, x: 0.0 }),
    build(c) {
      const K = sheet({ r: 165, cy: 301, foot: 689, lift: 0.034 }), U = K.u;
      const MINT = '#b9cfbe', MID = '#79a698', TEAL = '#4b7a74', DARK = '#416b69', RUST = '#8f3a2e', GOLDP = '#ad8a52', BEIGE = '#b8916e', SKIRT = '#83b3a2';
      // a1 = front close-up of the sheet (4.1667 px per sheet px, origin 125, 385), a3 = back close-up
      const X1 = (X) => (125 + X / 4.16667 - 303) / U, Y1 = (Y) => K.y(385 + Y / 4.16667);
      const sdf = columnSdf({ pad: 0.055, k: 0.05,
        n: 2.4,
        a: profile([[0.05, 0.570], [0.30, 0.520], [0.50, 0.455], [0.70, 0.408], [0.82, 0.415], [0.96, 0.375], [1.14, 0.340]]),
        // chest and collar pass in front of the ring (its lower front face reaches z 0.25), the neck band behind it
        b: profile([[0.05, 0.440], [0.18, 0.425], [0.30, 0.395], [0.44, 0.350], [0.57, 0.315], [0.70, 0.298], [0.84, 0.292], [1.14, 0.288]]),
        bb: profile([[0.05, 0.470], [0.18, 0.450], [0.30, 0.415], [0.44, 0.360], [0.57, 0.320], [0.70, 0.296], [0.84, 0.300], [1.14, 0.310]]) });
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
      const silk = (map, rough = 0.55) => clothMat(map, rough, { envMapIntensity: 0.38 });
      const robeMat = silk(robeMap), side = 1.62;
      const fold = (a, y) => 0.010 * sm01((0.5 - y) / 0.25) * Math.cos(a * 11); // gentle drape near the hem
      const robeOpts = { y1: 1.13, nv: 40, mat: robeMat, ty0: T0, ty1: T1 };
      const slit = (y) => 0.05 * clamp01((0.42 - y) / 0.16);
      const back = drape(S, { ...robeOpts, y0: HEM + 0.028, y1: (u) => mix(1.02, 1.10, Math.sin(u * PI)), nu: 90, lift: fold, aL: (y) => side + slit(y) * 0.5, aR: (y) => 2 * PI - side - slit(y) * 0.5 });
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
        fillArt(ctx, lines('hfCollar'), px, '#d8b068', { edge: 'rgba(70,20,14,0.5)', w: 1.5 });
        ctx.strokeStyle = 'rgba(110,145,128,0.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(905, 215); ctx.lineTo(740, 392); ctx.stroke(); ctx.beginPath(); ctx.moveTo(582, 215); ctx.lineTo(640, 285); ctx.stroke();
        // obi
        ctx.fillStyle = RUST; ctx.fillRect(400, 395, 690, 148); ctx.fillStyle = '#c49a5c'; ctx.fillRect(400, 395, 690, 15); ctx.fillRect(400, 527, 690, 16);
        ctx.fillStyle = 'rgba(60,16,10,0.35)'; ctx.fillRect(400, 410, 690, 3); ctx.fillRect(400, 524, 690, 3);
        fillArt(ctx, lines('hfObi'), px, '#cfa35c', { edge: 'rgba(60,16,10,0.5)', w: 1.5 });
        // front panel with gold frame
        ctx.fillStyle = '#c4a068'; ctx.fillRect(560, 543, 360, 600);
        poly([[650, 543], [834, 543], [836, 700], [868, 1028], [742, 1086], [616, 1028], [648, 700]], DARK);
        const g = ctx.createLinearGradient(0, 545, 0, 1080); g.addColorStop(0, 'rgba(20,50,50,0.28)'); g.addColorStop(0.2, 'rgba(120,170,160,0.12)'); g.addColorStop(1, 'rgba(120,180,170,0.10)'); poly([[650, 543], [834, 543], [868, 1028], [742, 1086], [616, 1028]], g);
        dust(500, 3, 'rgba(244,222,170,0.5)')(600, 545, 660, 1090); dust(500, 5, 'rgba(244,222,170,0.5)')(830, 545, 890, 1090);
        fillArt(ctx, lines('hfPanel'), px, '#b3915a', { edge: 'rgba(24,54,52,0.5)', w: 1.6, shade: () => dust(2600, 9, 'rgba(246,228,180,0.55)')(600, 580, 880, 1060) });
        lotus(ctx, 742, 1000, 1, 1);
      });
      // petal lines inside a traced lotus (close-up px, y down)
      function lotus(ctx, x, y, kx, ky) {
        ctx.strokeStyle = 'rgba(86,72,44,0.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        const q = (pts) => { ctx.beginPath(); ctx.moveTo(x + pts[0] * kx, y + pts[1] * ky); ctx.quadraticCurveTo(x + pts[2] * kx, y + pts[3] * ky, x + pts[4] * kx, y + pts[5] * ky); ctx.stroke(); };
        [-1, 1].forEach((s) => { q([s * 6, 16, s * 26, -8, s * 3, -34]); q([s * 12, 16, s * 38, -2, s * 30, -26]); q([s * 18, 18, s * 46, 10, s * 50, -8]); q([s * 4, 18, s * 30, 22, s * 60, 14]); });
      }
      const planar = (x, y) => [(x + FX) / (2 * FX), (y - F0) / (F1 - F0)], fm = silk(frontMap, 0.58);
      const FP = (o) => { const m = frontPiece(S, { uvOf: planar, mat: fm, ...o }); body.add(m); return m; };
      FP({ xL: (y) => -inner(y) - 0.03, xR: (y) => inner(y) + 0.03, y0: Y1(420), y1: 1.14, lift: -0.014, nu: 24, nv: 26 });               // chest
      const band = (pts, w, off, tuck = 0) => { // collar strip through close-up points
        const cu = new THREE.CatmullRomCurve3(pts.map(([X, Y]) => V3(X1(X), Y1(Y), 0)), false, 'centripetal'), prof = [[-1, -0.012], [-1, 0.004], [-0.9, 0.009], [0, 0.011], [0.9, 0.009], [1, 0.004], [1, -0.012]];
        body.add(mesh(gridGeo(prof.length - 1, 36, (u, v) => {
          const [k, h] = prof[Math.round(u * (prof.length - 1))], p = cu.getPoint(v), t = cu.getTangent(v), x = p.x - t.y * k * w / 2, y = p.y + t.x * k * w / 2;
          return S.p(S.at(x, y), y, off + h - tuck * sm01((v - 0.75) / 0.25));
        }, (u, v) => { const k = prof[Math.round(u * (prof.length - 1))][0], p = cu.getPoint(v), t = cu.getTangent(v); return planar(p.x - t.y * k * w / 2, p.y + t.x * k * w / 2); }), fm));
      };
      band([[606, 106], [622, 135], [665, 195], [705, 245]], 0.096, -0.012); band([[884, 106], [872, 126], [800, 215], [640, 385]], 0.104, -0.004, 0.010);
      FP({ xL: (y) => -inner(y) - 0.035, xR: (y) => inner(y) + 0.035, y0: Y1(543), y1: Y1(395), lift: -0.002, thick: 0.02, nu: 26, nv: 8 }).name = 'hanfu_obi';
      // obi all the way round (the back shows between robe and scarf)
      const plain = accMat(RUST, 0.6, 0, { side: THREE.DoubleSide }), goldTrim = accMat('#b58a4e', 0.45, 0.25);
      body.add(drape(S, { aL: 2.0, aR: 2 * PI - 2.0, y0: Y1(543), y1: Y1(395), lift: (a) => 0.012 - 0.03 * sm01((Math.abs(a - PI) - 0.9) / 0.24), nu: 30, nv: 6, mat: plain, ty0: 0, ty1: 1 }));
      [Y1(402), Y1(536)].forEach((y) => { const p = []; for (let i = 0; i <= 20; i++) { const a = PI - 1.1 + i / 20 * 2.2; p.push(S.p(a, y, 0.013 - 0.03 * sm01((Math.abs(a - PI) - 0.9) / 0.2))); } body.add(tube(p, 0.007, goldTrim, 40, 6)); });
      const panel = FP({ xL: (y) => X1(mix(635, 598, clamp01((Y1(545) - y) / (Y1(545) - Y1(1035))))), xR: (y) => X1(mix(848, 886, clamp01((Y1(545) - y) / (Y1(545) - Y1(1035))))),
        y0: (u) => Y1(1106 - 70 * Math.abs(u * 2 - 1)), y1: Y1(540), lift: (x, y) => -0.020 + 0.018 * clamp01((0.7 - y) / 0.5), thick: 0.014, nu: 20, nv: 26 });
      panel.name = 'hanfu_panel';

      // ---- lapel bands: traced vine, continuing around the neck at the back ----
      const LM = wafukuTexture(256, 2048, (ctx, w, h) => {
        const y0 = HEM, y1 = 1.15; ctx.fillStyle = DARK; ctx.fillRect(0, 0, w, h);
        const m = (p) => { const y = K.dy(p[1]), x = -p[0] / U, i = inner(y), o = outer(y); return [clamp01((x - i) / (o - i)) * w, (y1 - y) / (y1 - y0) * h]; };
        fillArt(ctx, lines('hfLapel'), m, '#b3925b', { edge: 'rgba(20,48,46,0.45)', w: 1.2 });
        ctx.fillStyle = 'rgba(16,44,42,0.35)'; ctx.fillRect(0, 0, 6, h); ctx.fillRect(w - 6, 0, 6, h);
      });
      const lm = silk(LM, 0.6);
      [-1, 1].forEach((s) => {
        const m = frontPiece(S, { xL: (y) => s * inner(y), xR: (y) => s * outer(y), y0: HEM - 0.004, y1: 1.15, lift: (x, y) => 0.011 + fold(S.at(x, y), y), thick: 0.016, nu: 6, nv: 52, mat: lm, uvOf: null });
        if (s < 0) { const idx = m.geometry.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } m.geometry.computeVertexNormals(); }
        m.name = 'hanfu_lapel'; body.add(m);
      });
      const neckMap = wafukuTexture(1024, 96, (ctx, w, h) => { // the same vine laid sideways
        ctx.fillStyle = DARK; ctx.fillRect(0, 0, w, h);
        const m = (p) => { const y = K.dy(p[1]), x = -p[0] / U, i = inner(y), o = outer(y); return [((1.12 - y) / 0.62) * w, clamp01((x - i) / (o - i)) * h]; };
        fillArt(ctx, lines('hfLapel').filter((p) => K.dy(p[0][1]) > 0.5), m, '#b3925b', { edge: 'rgba(20,48,46,0.5)', w: 2 });
      });
      { const o = { aL: 2.30, aR: 2 * PI - 2.30, y0: (u) => mix(1.015, 1.035, Math.sin(u * PI)), y1: (u) => mix(1.085, 1.105, Math.sin(u * PI)), lift: 0.012, nu: 40, nv: 5, mat: silk(neckMap, 0.6), ty0: 0, ty1: 1 }, m = drape(S, o), V = m.geometry.attributes.uv, W = 41;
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
      body.add(frontPiece(S, { xL: (y) => -inner(y) - 0.03, xR: (y) => inner(y) + 0.03, y0: Y1(492), y1: Y1(441), lift: (x, y) => 0.000 + 0.0022 * Math.sin((y - Y1(492)) * 330), thick: 0.012, nu: 26, nv: 14, mat: sashMat }));
      const buckle = mesh(new THREE.SphereGeometry(1, 32, 20), carved); { const h = new THREE.Group(); buckle.scale.set(0.066, 0.0445, 0.017); h.add(buckle); const r = mesh(new THREE.TorusGeometry(0.0615, 0.0052, 8, 48), jade); r.scale.y = 0.68; r.position.z = 0.004; h.add(r); pinTo(h, S, 0, Y1(470), 0.006); body.add(h); }
      const knotY = Y1(468), kx = X1(606);
      const strip = (pts, w0, w1, lift, puff) => { // pts: close-up centre line, top → bottom
        const cu = new THREE.CatmullRomCurve3(pts.map(([X, Y]) => V3(X1(X), Y1(Y), 0)), false, 'centripetal');
        return mesh(gridGeo(8, 30, (u, v) => { const p = cu.getPoint(v), k = u * 2 - 1, w = mix(w0, w1, sm01(v * 1.6)), x = p.x + k * w / 2, y = p.y + (v > 0.98 ? k * -0.012 : 0); return S.p(S.at(x, y), y, lift(v) + 0.005 * (1 - k * k) + (puff ? puff(v) : 0)); }), sashMat);
      };
      const drop = new THREE.Group(); drop.name = 'hanfu_bow';
      drop.add(strip([[612, 470], [600, 640], [578, 800], [545, 975]], 0.030, 0.066, (v) => mix(0.004, 0.024, sm01(v * 3)) - 0.012 * sm01((v - 0.6) / 0.4)));
      drop.add(strip([[606, 470], [588, 560], [574, 664]], 0.030, 0.072, () => 0.012, (v) => 0.034 * Math.sin(Math.min(1, v * 1.02) * PI) ** 0.8));
      drop.add(strip([[612, 470], [606, 560], [590, 662]], 0.026, 0.060, () => 0.008));
      const knot = sphere(0.0265, sashMat, [0, 0, 0], [0.78, 1.15, 0.7]); pinTo(knot, S, S.at(kx, knotY), knotY, 0.010); drop.add(knot); body.add(drop);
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
      fuse(pend); { const a = S.at(X1(884), Y1(455)); pend.position.copy(S.p(a, Y1(455), 0.004)); pend.rotation.x = -0.24; }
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
        [false, true].forEach((f) => fillArt(ctx, lines('hfCuff'), m(0, f), '#b3925b', { edge: 'rgba(20,48,46,0.45)', w: 1.2 }));
        ctx.fillStyle = '#335a58'; ctx.fillRect(0, 0, w, 7); ctx.fillRect(0, h - 7, w, 7);
      });
      const white = accMat('#f0ede6', 0.75, 0, { side: THREE.DoubleSide }), smat = silk(sleeveMap), cmat = silk(cuffMap, 0.6), arms = armGroups();
      const gauze = new THREE.MeshStandardMaterial({ color: srgbColor('#dcb09b'), roughness: 0.42, metalness: 0, transparent: true, opacity: 0.80, side: THREE.DoubleSide, envMapIntensity: 0.55 });
      const gauzeEdge = accMat('#d3a28a', 0.55);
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
        g.add(ribbon(keys, gauze, { nu: 22, nv: 70, fold: foldF(0.0075) })); edges(g, keys);
        const h = new THREE.Group(); h.add(g); g.position.copy(PIV(s)).negate(); h.quaternion.copy(rest(s)); arms[k].add(h);
        g.name = `hanfu_sleeve_${k}`;
      });
      c.sleeves(arms);
      // back of the scarf: hangs in a curve between the arms, in front of the tail
      const bz = (y) => ZC - S.r(PI, y) - 0.022;
      const bk = [joints.L, ...[[-0.34, 0.795, 0.090], [-0.18, 0.705, 0.088], [0, 0.672, 0.086], [0.18, 0.705, 0.088], [0.34, 0.795, 0.090]].map(([x, y, h]) => [[x, y, Math.min(bz(y), bz(y - 0.07)) - 0.004 + 0.02 * sm01((Math.abs(x) - 0.2) / 0.14)], [x * 0.14, -h, -0.012]]), joints.R];
      const scarf = new THREE.Group(); scarf.name = 'hanfu_scarf'; scarf.add(ribbon(bk, gauze, { nu: 22, nv: 70, fold: foldF(0.0075) })); edges(scarf, bk); c.body(scarf);

      // ---- shoes: tan cloth, white sole and toe ----
      c.body(shoePair({ w: 0.140, l: 0.215, z: 0.105, top: 0.075, slope: 0.04, toeH: 0.092, sole: 0.036, soleHex: '#e4ded5', round: 3.0, paint: (ctx, side, G) => {
        PT.fill(ctx, G, '#a88469');
        if (side === 'front') [-1, 1].forEach((s) => { const X = s * 0.178; PT.poly(ctx, [[X - 0.15, -0.02], [X - 0.15, 0.02], [X - 0.05, 0.052], [X + 0.05, 0.052], [X + 0.15, 0.02], [X + 0.15, -0.02]], '#e6e0d6'); PT.curve(ctx, [[X - 0.15, 0.026], [X - 0.05, 0.058], [X + 0.05, 0.058], [X + 0.15, 0.026]], 0.006, '#4d8a80');
          stitch(ctx, lines('qipaoCloud'), ([x, y]) => [X + (x + 46) * 0.0017, 0.026 - (y - 293) * 0.0019], 0.0038, { gold: '#b98d72', edge: null, light: null }); });
        if (side === 'side') { PT.poly(ctx, [[0.215, 0.12], [0.255, 0.05], [0.26, -0.02], [0.40, -0.02], [0.40, 0.12]], '#e6e0d6'); fillArt(ctx, lines('hfShoe'), ([x, y]) => [x / U * 1.05, 0.068 - y / U], '#5f9488', { edge: '#c9b184', w: 0.002 }); stitch(ctx, lines('qipaoShoe'), ([x, y]) => [-0.045 - x / 206, 0.045 - y / 206], 0.004, { gold: '#d2b98c', edge: null, light: null }); }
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

  return LIST;
})();
