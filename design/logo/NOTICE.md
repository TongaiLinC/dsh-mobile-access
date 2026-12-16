# 鲸鱼娘素材署名与授权 / Whale-girl artwork notice

`lib/assets/` 中的鲸鱼娘形象（`whale-girl.png` 以及由它合成的 `icon-*.png`、
`apple-touch-icon-180.png`、`favicon-32.png`、`splash-*.png`、`preview.png`）
**不是** dsh-mobile-access 代码的一部分，其著作权归原作者所有，**不适用**本项目的
MIT 代码许可证，而是按 **CC BY-NC-SA 4.0**（署名—非商业性使用—相同方式共享 4.0
国际）单独授权。许可证全文见同目录
`LICENSE-whale-girl-CC-BY-NC-SA-4.0.txt`。

## 署名 / Attribution

- 角色形象来源：**上善无形**（原创 OC「溟月」）
- DeepSeek 元素二创（女仆鲸鱼娘）：**ZipZipPipe**（GPT Image 2）
- `improved-1.png` 去伪影 / 去涂抹修复：**QYQCAMIAO**
- 素材整理仓库：`fornarwhal/deepseek-whale-girl-icon`
  （<https://github.com/fornarwhal/deepseek-whale-girl-icon>）

## 本项目的使用与改动

- `whale-girl.png`：仓库中 `improved-1.png` 的原样副本（透明底，984 × 984）。
- `icon-192.png`、`icon-512.png`、`icon-maskable-192.png`、`icon-maskable-512.png`、
  `apple-touch-icon-180.png`：以 `improved-1.png` 为素材，经 `generate.py` 合成——
  裁切缩放后置于自绘的「月轮海窗」背景（深海渐变、声呐涟漪、信号弧、星芒、气泡）之上；
  maskable 版本把主体缩入 80% 安全圆。
- `favicon-32.png`：依据同一角色与配色重新绘制的简化白鲸剪影（矢量风格），
  与上述素材同样按 CC BY-NC-SA 4.0 共享。
- `splash-*.png`、`preview.png`：由上述图标与自绘背景、字标排版组成。

上述合成与重绘属于对原素材的**改编（Adapted Material）**，因此同样以
**CC BY-NC-SA 4.0** 许可发布。再分发这些图片时请保留本署名、许可证链接并注明是否
做过修改，且不得用于商业目的；对改编作品的再分发须采用相同许可证。

> 原仓库说明：仓库图片来自网络流传，具体作者未完全确认；如原作者认为不妥，
> 请联系删除。此处保留该声明。

## 备注

- 如你是版权方并希望以其他条款授权，或希望更换为完全自有的标识，
  可直接替换 `lib/assets/whale-girl.png` 后重新运行 `python lib/assets/generate.py`，
  或整体替换 `icon-*`、`splash-*` 等 PNG（文件名保持不变即可被 `lib/pwa.js` 引用）。
- 本项目代码（包括 `generate.py`）仍按根目录 `LICENSE`（MIT）发布。
