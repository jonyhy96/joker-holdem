import React, { useRef, useState } from 'react';
import { Check, Dices, ImagePlus, Trash2, X } from 'lucide-react';
import { PRESET_AVATARS, isImageAvatar } from '../api.js';
import { sfx } from '../sound.js';

const FUN_NICKNAMES = [
  '河牌战神',
  '小丑王牌',
  '全下不眨眼',
  '偷池大师',
  '顺子收割机',
  '皇家同花顺',
  '冷静算牌手',
  '翻牌奇迹',
  '筹码收割者',
  '德州老狐狸',
];

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('不支持的图片格式'));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('浏览器不支持图片裁剪'));
          return;
        }
        // Center-crop square
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        let quality = 0.8;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 22_000 && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 25_000) {
          reject(new Error('图片过大，请换一张更小的图片'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfileModal({
  currentName,
  currentAvatar,
  inTable,
  busy,
  onSave,
  onClose,
}) {
  const [nameInput, setNameInput] = useState(currentName || '');
  const [avatarVal, setAvatarVal] = useState(currentAvatar || '');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('请选择图片文件（JPG / PNG / WebP）');
      return;
    }
    setUploadError('');
    setUploading(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      sfx.playButton();
      setAvatarVal(compressed);
    } catch (err) {
      setUploadError(err.message || '图片处理失败');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = nameInput.trim().slice(0, 20);
    if (inTable && !trimmed) {
      setUploadError('牌桌内昵称不能为空');
      return;
    }
    sfx.playButton();
    const ok = await onSave({ nickname: trimmed, avatar: avatarVal });
    if (ok !== false) {
      onClose();
    }
  };

  const previewChar = (nameInput.trim() || currentName || '牌')[0];

  return (
    <div
      className="balatro-modal-overlay"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="balatro-modal profile-modal" onClick={(e) => e.stopPropagation()}>
        <div className="balatro-modal-header">
          <div>
            <h2 className="pixel-title">🪪 修改头像与名称</h2>
            <p className="modal-subtitle">
              {inTable ? '保存后立即同步给全桌好友' : '在大厅与牌桌中展示给好友'}
            </p>
          </div>
          <button
            type="button"
            className="btn-arcade btn-arcade--dark btn-arcade--sm btn-icon"
            onClick={onClose}
            aria-label="关闭"
          >
            <X size={16} />
          </button>
        </div>

        <form className="profile-form" onSubmit={handleSubmit}>
          {/* Live Preview + Upload */}
          <div className="profile-preview-card">
            <div className="profile-avatar-circle">
              {isImageAvatar(avatarVal) ? (
                <img src={avatarVal} alt="头像预览" />
              ) : avatarVal ? (
                <span className="profile-avatar-emoji">{avatarVal}</span>
              ) : (
                <span className="profile-avatar-initial">{previewChar}</span>
              )}
            </div>

            <div className="profile-preview-actions">
              <div className="profile-preview-name">
                {nameInput.trim() || currentName || '未设置昵称'}
              </div>
              <div className="profile-upload-row">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  disabled={uploading || busy}
                  className="btn-arcade btn-arcade--blue btn-arcade--sm"
                  onClick={() => {
                    sfx.playButton();
                    fileInputRef.current?.click();
                  }}
                >
                  <ImagePlus size={14} />
                  {uploading ? '处理中...' : '上传照片'}
                </button>
                {avatarVal && (
                  <button
                    type="button"
                    disabled={busy}
                    className="btn-arcade btn-arcade--dark btn-arcade--sm"
                    onClick={() => {
                      sfx.playButton();
                      setAvatarVal('');
                    }}
                    title="恢复默认首字头像"
                  >
                    <Trash2 size={13} /> 清除
                  </button>
                )}
              </div>
            </div>
          </div>

          {uploadError && <div className="profile-error-msg">{uploadError}</div>}

          {/* Nickname Input */}
          <div className="profile-field-block">
            <span className="dice-section-title">牌桌名称（最多 20 字）</span>
            <div className="profile-name-row">
              <input
                id="profile-name-input"
                type="text"
                maxLength={20}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (uploadError) setUploadError('');
                }}
                placeholder="输入你的牌桌名称"
                className="join-code-input"
              />
              <button
                type="button"
                className="btn-arcade btn-arcade--dark btn-arcade--sm"
                onClick={() => {
                  sfx.playButton();
                  const picked = FUN_NICKNAMES[Math.floor(Math.random() * FUN_NICKNAMES.length)];
                  setNameInput(picked);
                }}
                title="随机趣味昵称"
              >
                <Dices size={14} /> 随机
              </button>
            </div>
          </div>

          {/* Preset Emoji Avatars Grid */}
          <div className="profile-field-block">
            <span className="dice-section-title">或选择个性头像</span>
            <div className="avatar-preset-grid">
              {PRESET_AVATARS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`avatar-preset-btn ${avatarVal === emoji ? 'is-selected' : ''}`}
                  onClick={() => {
                    sfx.playButton();
                    setAvatarVal(emoji);
                    setUploadError('');
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <button
            id="btn-save-profile"
            type="submit"
            disabled={busy || uploading}
            className="btn-arcade btn-arcade--green btn-arcade--lg btn-full"
          >
            <Check size={17} />
            {busy ? '保存中...' : inTable ? '保存并同步到牌桌' : '保存头像与名称'}
          </button>
        </form>
      </div>
    </div>
  );
}
