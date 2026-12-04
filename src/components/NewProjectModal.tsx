/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import React from 'react';
import { X, Upload, Loader2, Edit3, Trash2, Image as ImageIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useProjects } from '../context/ProjectContext';
import { CATEGORIES } from '../types';
import { compressImage, THUMBNAIL_COMPRESS_OPTIONS, AVATAR_COMPRESS_OPTIONS, getDataUrlByteSize } from '../lib/imageCompressor';

export default function NewProjectModal() {
  const { isModalOpen, setIsModalOpen, addProject, editingProject, setEditingProject, updateProject, deleteProject, user } = useProjects();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    team: '',
    category: CATEGORIES[1],
    description: '',
    thumbnail: '',
    projectUrl: '',
    ownerAvatar: '',
  });

  useEffect(() => {
    setSubmitError(null);
    setErrors({});
    if (editingProject) {
      setFormData({
        title: editingProject.title,
        team: editingProject.team,
        category: editingProject.category,
        description: editingProject.description,
        thumbnail: editingProject.thumbnail || '',
        projectUrl: editingProject.projectUrl || '',
        ownerAvatar: editingProject.ownerAvatar || '',
      });
    } else {
      setFormData({ 
        title: '', 
        team: user?.displayName || '', 
        category: CATEGORIES[1], 
        description: '', 
        thumbnail: '', 
        projectUrl: '',
        ownerAvatar: user?.photoURL || '',
      });
    }
  }, [editingProject, isModalOpen, user]);

  if (!isModalOpen) return null;

  const isValidLogoSource = (value: string) => {
    const trimmed = value.trim();
    return /^data:image\//i.test(trimmed) || /^https?:\/\/.+/i.test(trimmed);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setEditingProject(null);
    setSubmitError(null);
    setErrors({});
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.title.trim()) newErrors.title = 'Title is required';
    if (!formData.team.trim()) newErrors.team = 'Owner name is required';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (!formData.projectUrl.trim()) newErrors.projectUrl = 'App URL is required';
    if (!formData.thumbnail.trim()) {
      newErrors.thumbnail = 'กรุณาใส่รูป Logo แอป (อัปโหลดไฟล์หรือวางลิงก์รูปภาพ) | App Logo is required';
    } else if (!isValidLogoSource(formData.thumbnail)) {
      newErrors.thumbnail = 'ลิงก์รูป Logo ไม่ถูกต้อง กรุณาอัปโหลดไฟล์หรือใช้ลิงก์ https:// | Invalid Logo URL';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsProcessingImage(true);
      setSubmitError(null);
      try {
        const compressed = await compressImage(file, THUMBNAIL_COMPRESS_OPTIONS);
        setFormData((prev) => ({ ...prev, thumbnail: compressed }));
        setErrors((prev) => {
          const next = { ...prev };
          delete next.thumbnail;
          return next;
        });
      } catch (error) {
        console.error("Error compressing thumbnail:", error);
        setErrors((prev) => ({
          ...prev,
          thumbnail: 'ไม่สามารถประมวลผลไฟล์รูป Logo ได้ กรุณาลองไฟล์อื่น | Failed to process Logo image',
        }));
      } finally {
        setIsProcessingImage(false);
        e.target.value = '';
      }
    }
  };

  const handleOwnerAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsProcessingImage(true);
      setSubmitError(null);
      try {
        const compressed = await compressImage(file, AVATAR_COMPRESS_OPTIONS);
        setFormData((prev) => ({ ...prev, ownerAvatar: compressed }));
      } catch (error) {
        console.error("Error compressing owner avatar:", error);
      } finally {
        setIsProcessingImage(false);
        e.target.value = '';
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessingImage) return;
    if (!validate()) return;

    setIsSubmitting(true);
    setSubmitError(null);
    
    try {
      // Enforce Ultra-Compact WebP limits on base64 & remote URLs
      let finalThumbnail = formData.thumbnail.trim();
      let finalOwnerAvatar = formData.ownerAvatar.trim();

      if (finalThumbnail && finalThumbnail.startsWith('data:image/')) {
        try {
          finalThumbnail = await compressImage(finalThumbnail, THUMBNAIL_COMPRESS_OPTIONS);
        } catch (err) {
          console.warn("Failed to re-compress thumbnail, using original:", err);
        }
      }

      if (!finalThumbnail || !isValidLogoSource(finalThumbnail)) {
        setErrors((prev) => ({
          ...prev,
          thumbnail: 'กรุณาใส่รูป Logo แอป (อัปโหลดไฟล์หรือวางลิงก์รูปภาพ) | App Logo is required',
        }));
        setIsSubmitting(false);
        return;
      }

      if (finalOwnerAvatar && finalOwnerAvatar.startsWith('data:image/')) {
        try {
          finalOwnerAvatar = await compressImage(finalOwnerAvatar, AVATAR_COMPRESS_OPTIONS);
        } catch (err) {
          console.warn("Failed to re-compress avatar, using original:", err);
        }
      }

      if (editingProject) {
        await updateProject(editingProject.id, {
          title: formData.title,
          team: formData.team,
          category: formData.category,
          description: formData.description,
          thumbnail: finalThumbnail,
          projectUrl: formData.projectUrl,
          ownerAvatar: finalOwnerAvatar || user?.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(formData.team || 'User')}`,
        });
        setEditingProject(null);
        setIsModalOpen(false);
      } else {
        await addProject({
          title: formData.title,
          team: formData.team,
          category: formData.category,
          description: formData.description,
          thumbnail: finalThumbnail,
          projectUrl: formData.projectUrl,
          ownerAvatar: finalOwnerAvatar || user?.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(formData.team || 'User')}`,
        });
      }
    } catch (err: any) {
      console.error("Failed to submit project: ", err);
      // Simplify Firestore's raw error messages to be user-friendly
      let readableError = err?.message || String(err);
      if (readableError.includes("permission-denied") || readableError.includes("Missing or insufficient permissions")) {
        readableError = "Permission denied. Please ensure you are logged in with the correct email.";
      }
      setSubmitError(readableError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingProject) return;
    if (window.confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบแอป "${editingProject.title}"? การกระทำนี้ไม่สามารถย้อนกลับได้`)) {
      setIsSubmitting(true);
      setSubmitError(null);
      try {
        await deleteProject(editingProject.id);
        handleClose();
      } catch (err: any) {
        console.error("Failed to delete project: ", err);
        let readableError = err?.message || String(err);
        if (readableError.includes("permission-denied") || readableError.includes("Missing or insufficient permissions")) {
          readableError = "Permission denied. You do not have permission to delete this project.";
        }
        setSubmitError(readableError);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        />

        {/* Modal Content */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100"
        >
          <div className="p-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-bold text-slate-800">
                  {editingProject ? 'Edit App' : 'Launch New App'}
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {editingProject ? 'Make changes to your innovation' : 'Share your innovation with the company'}
                </p>
              </div>
              <button 
                onClick={handleClose}
                className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {submitError && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 text-xs font-bold leading-relaxed"
                >
                  {submitError}
                </motion.div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">App Title</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Enter project name"
                    className={`w-full px-4 py-3 bg-slate-50 border rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all outline-none ${
                        errors.title ? 'border-red-300 bg-red-50' : 'border-slate-100'
                    }`}
                  />
                  {errors.title && <p className="text-red-500 text-[10px] font-bold mt-1 uppercase tracking-wider">{errors.title}</p>}
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Owner Name</label>
                  <input
                    type="text"
                    value={formData.team}
                    onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                    placeholder="Enter owner name"
                    className={`w-full px-4 py-3 bg-slate-50 border rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all outline-none ${
                        errors.team ? 'border-red-300 bg-red-50' : 'border-slate-100'
                    }`}
                  />
                  {errors.team && <p className="text-red-500 text-[10px] font-bold mt-1 uppercase tracking-wider">{errors.team}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all outline-none appearance-none"
                  >
                    {CATEGORIES.slice(1).map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">App URL</label>
                  <input
                    type="url"
                    value={formData.projectUrl}
                    onChange={(e) => setFormData({ ...formData, projectUrl: e.target.value })}
                    placeholder="https://project-demo.com"
                    className={`w-full px-4 py-3 bg-slate-50 border rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all outline-none ${
                        errors.projectUrl ? 'border-red-300 bg-red-50' : 'border-slate-100'
                    }`}
                  />
                  {errors.projectUrl && <p className="text-red-500 text-[10px] font-bold mt-1 uppercase tracking-wider">{errors.projectUrl}</p>}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                  <label className="block text-sm font-bold text-slate-700">
                    App Logo (รูปโลโก้แอป) <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] text-slate-500">
                    กรุณาใส่รูปโลโก้ที่สื่อถึงแอปของคุณ
                  </span>
                </div>
                <div className="flex gap-4 items-start">
                  <div className="flex-1">
                    <input
                      type="text"
                      value={formData.thumbnail}
                      onChange={(e) => {
                        const value = e.target.value;
                        setFormData({ ...formData, thumbnail: value });
                        if (errors.thumbnail && value.trim()) {
                          setErrors((prev) => {
                            const next = { ...prev };
                            delete next.thumbnail;
                            return next;
                          });
                        }
                      }}
                      placeholder="อัปโหลดไฟล์รูป Logo หรือวางลิงก์รูปภาพ (https://...)..."
                      className={`w-full px-4 py-3 bg-slate-50 border rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all outline-none text-sm ${
                        errors.thumbnail ? 'border-red-300 bg-red-50' : 'border-slate-100'
                      }`}
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                       <span className="text-[10px] text-slate-400 font-bold uppercase">or</span>
                       <label className="cursor-pointer text-[10px] font-bold text-indigo-600 hover:text-indigo-700 uppercase tracking-wider flex items-center gap-1">
                         {isProcessingImage ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                         {isProcessingImage ? 'Optimizing...' : 'Upload Logo File'}
                         <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} disabled={isProcessingImage} />
                       </label>
                       <span className="text-[10px] text-emerald-600 font-semibold">
                         (Auto WebP ≤360px / ≤35KB)
                       </span>
                       {formData.thumbnail?.startsWith('data:image/') && (
                         <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                           {(getDataUrlByteSize(formData.thumbnail) / 1024).toFixed(1)} KB
                         </span>
                       )}
                    </div>
                    {errors.thumbnail && (
                      <p className="text-red-500 text-[11px] font-bold mt-1.5">{errors.thumbnail}</p>
                    )}
                  </div>
                  {formData.thumbnail ? (
                    <div className="w-20 h-20 rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 flex-shrink-0 p-1.5 flex items-center justify-center">
                      <img src={formData.thumbnail} alt="Logo Preview" className="w-full h-full object-contain" />
                    </div>
                  ) : (
                    <div
                      className={`w-20 h-20 rounded-2xl border-2 border-dashed flex-shrink-0 flex flex-col items-center justify-center gap-1 text-[10px] font-semibold ${
                        errors.thumbnail
                          ? 'border-red-300 bg-red-50/70 text-red-400'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                      }`}
                    >
                      <ImageIcon className="w-5 h-5" />
                      <span>Logo</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Owner Picture (Profile Picture)</label>
                <div className="flex gap-4 items-start">
                  <div className="flex-1">
                    <input
                      type="text"
                      value={formData.ownerAvatar}
                      onChange={(e) => setFormData({ ...formData, ownerAvatar: e.target.value })}
                      placeholder="Paste image URL (or leave blank to use default)..."
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all outline-none text-sm"
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                       <span className="text-[10px] text-slate-400 font-bold uppercase">or</span>
                       <label className="cursor-pointer text-[10px] font-bold text-indigo-600 hover:text-indigo-700 uppercase tracking-wider flex items-center gap-1">
                         {isProcessingImage ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                         {isProcessingImage ? 'Optimizing...' : 'Upload Avatar'}
                         <input type="file" className="hidden" accept="image/*" onChange={handleOwnerAvatarFileChange} disabled={isProcessingImage} />
                       </label>
                       <span className="text-[10px] text-emerald-600 font-semibold">
                         (Auto WebP ≤96px / ≤10KB)
                       </span>
                       {formData.ownerAvatar?.startsWith('data:image/') && (
                         <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono">
                           {(getDataUrlByteSize(formData.ownerAvatar) / 1024).toFixed(1)} KB
                         </span>
                       )}
                    </div>
                  </div>
                  {formData.ownerAvatar && (
                    <div className="w-20 h-20 rounded-full overflow-hidden border border-slate-100 bg-slate-50 flex-shrink-0 shadow-sm animate-fade-in">
                      <img src={formData.ownerAvatar} alt="Owner Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Description</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe the problem, solution, and potential impact..."
                  className={`w-full px-4 py-3 bg-slate-50 border rounded-2xl focus:ring-2 focus:ring-indigo-500 transition-all outline-none resize-none ${
                    errors.description ? 'border-red-300 bg-red-50' : 'border-slate-100'
                  }`}
                />
                {errors.description && <p className="text-red-500 text-[10px] font-bold mt-1 uppercase tracking-wider">{errors.description}</p>}
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                {editingProject ? (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isSubmitting}
                    className="px-4 py-3 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-2xl transition-all flex items-center justify-center gap-2 border border-rose-200 text-sm disabled:opacity-50"
                    title="Delete App"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>ลบแอป (Delete)</span>
                  </button>
                ) : (
                  <div className="hidden sm:block"></div>
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isSubmitting}
                    className="flex-1 sm:flex-initial px-5 py-3 border border-slate-200 text-slate-600 font-bold rounded-2xl hover:bg-slate-50 transition-all text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || isProcessingImage}
                    className="flex-1 sm:flex-initial px-6 py-3 bg-indigo-600 text-white font-bold rounded-2xl shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all disabled:opacity-70 text-sm"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        {editingProject ? <Edit3 className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
                        {editingProject ? 'Save Changes' : 'Publish App'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
