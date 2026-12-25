# 《货架大堵塞》风格圣经（2026-12-25 美术升级）

## 统一画风
- 黏土玩具 3D 渲染休闲手游风（clay/toy-like 3D render, soft rounded shapes, glossy highlight, chunky proportions），对标头部 Sort/Jam 品类（Color Block Jam / Goods Sort 的饱满货架密度），不做扁平 CSS 矩形、不做 emoji 主视觉。
- 光向：左上暖光，右下柔和投影；所有物件同一光向、同一描边强度（深棕柔边，无黑硬线）。
- 字体意图：粗圆体标题（系统粗体+深棕描边投影），数字大而圆；文字只留名称+数字。

## 色板（写死）
- 环境：深胡桃木 #4a2a12 / 中木 #7a4a26 / 暖灯 #ffd9a0 / 招牌红 #e63946 / 奶油 #fff3e0。
- 货箱 7 色（经典皮肤）：粉 #ef476f、黄 #ffd166、绿 #06d6a0、蓝 #118ab2、紫 #9b5de5、品红 #f15bb5、天蓝 #00bbf9；其余 23 皮肤为同一中性箱体程序染色（multiply），花纹叠加不变。
- UI：金 #ffd23e、橙按钮 #f28c28、绿确认 #38b24a、危险红 #ff6b6b。

## 生图提示词骨架（每张必带）
"cozy clay toy-like 3D render casual mobile game art, warm amber warehouse light from upper left, soft rounded chunky shapes, glossy highlights, deep walnut brown and cream palette, no text, no letters, no watermark"
- 抠底资产：纯品红底 #FF00FF solid magenta background, single subject centered, generous margin（本地色键抠底+羽化，绝不假棋盘格）。
- 背景：竖版仓库货架内景，上部两层满货+吊灯串灯+红白遮阳棚招牌区，中下部留空深色货架湾（给可点货箱），底部柜台；无人物无文字。

## 资产清单（对账，交付逐项核）
| # | 资产 | 源图 | 显示尺寸 | 用途 |
|---|---|---|---|---|
| 1 | 仓库背景 | assets-src/bg.png | 全画布 cover | 首屏氛围层（≥画布面积） |
| 2 | 中性货箱（白灰黏土箱+胶带+标签） | assets-src/crate.png | 列宽×1.62 高 | 全部货箱/托盘/飞行箱，7 色×24 皮肤染色 |
| 3 | 吉祥物仓管狐（抱箱） | assets-src/mascot.png | 约 92px 高 | 招牌旁/胜利面板 |
| 4 | 配送小货车 | assets-src/truck.png | 约 54px 宽 | 传送带右端/订单 |
| 5 | 购物推车 | assets-src/cart.png | 约 30px | 暂存架标签 |
| 6 | UI 图标表 4×4（金币/货箱/喇叭/静音/撤销/洗牌/万能星/地图/日历/无尽/调色盘/奖杯/锁/雪花/炸弹/盾牌） | assets-src/icons.png | 18–26px | HUD/订单/道具/模式/特殊箱，替代 emoji 主视觉 |

## 首屏覆盖口径
首屏可见元素：背景、5 列货箱（含深层）、招牌区、吉祥物、货车、推车、HUD 金币/关卡/声音、订单货车、道具三件图标、模式五钮图标 = 生图覆盖 ≥70%（仅文字/数字/按钮底色/虚线槽为程序绘制）。emoji 只许成就列表等次要角标，主视觉与主要图标禁用。

## 交付对账（2026-12-25 实测）
- 6 项资产全部落地内嵌单文件（base64 WebP 合计约 240KB，index.html 308KB）：bg 640×960 / crate 257×384 / mascot 263×340 / truck 320×263 / cart 160×166 / icons 512×512（4×4）。
- 源图在 assets-src/（4 张生图原图），抠底成品在 assets/；封面 covers/ 四尺寸已按新美术重做。
- 首屏生图覆盖：背景+货箱+吉祥物+货车+推车+HUD/订单/道具/模式图标，程序绘制仅文字数字、按钮底色、虚线槽、层板、托盘底，覆盖 ≥70% 达成。emoji 仅剩成就列表次要图标，主视觉与主要图标零 emoji（代码审计）。
