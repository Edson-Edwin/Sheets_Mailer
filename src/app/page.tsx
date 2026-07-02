"use client";

import { useState, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { UploadCloud, FileSpreadsheet, LayoutList, RefreshCw, AlertCircle, Filter, Check, Trash2, X, TableProperties, Code, GripVertical, Play, ChevronDown, ChevronUp, Mail, Code2, Copy, Terminal } from 'lucide-react';

type Condition = {
  operator: string;
  value: string;
};

export default function Home() {
  const [columns, setColumns] = useState<string[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [sheets, setSheets] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [conditions, setConditions] = useState<Record<string, Condition>>({});
  const [editingCondition, setEditingCondition] = useState<string | null>(null);
  const [rowData, setRowData] = useState<Record<string, any>[]>([]);
  const [viewMode, setViewMode] = useState<'table' | 'json'>('json');
  const [isDataExpanded, setIsDataExpanded] = useState(false);
  const [emailTemplate, setEmailTemplate] = useState('');
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailAttachment, setEmailAttachment] = useState('');
  const [previews, setPreviews] = useState<{to: string, subject: string, body: string}[]>([]);
  const [showScript, setShowScript] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSimModalOpen, setIsSimModalOpen] = useState(false);
  const [simCode, setSimCode] = useState('');
  const [simResult, setSimResult] = useState<{success: boolean, emails: any[], logs: string[], error?: string} | null>(null);
  const [copiedBadge, setCopiedBadge] = useState<string | null>(null);

  const handleCopyBadge = (col: string) => {
    navigator.clipboard.writeText(`{{${col}}}`);
    setCopiedBadge(col);
    setTimeout(() => setCopiedBadge(null), 2000);
  };

  const filteredData = useMemo(() => {
    if (!rowData || rowData.length === 0) return [];
    
    const condList = Object.entries(conditions).map(([col, cond]) => {
      const isNum = cond.operator === 'greater_than' || cond.operator === 'less_than';
      return {
        col,
        op: cond.operator,
        strVal: cond.value.toLowerCase(),
        numVal: isNum ? parseFloat(cond.value) : NaN
      };
    });
    
    if (condList.length === 0) return rowData;

    return rowData.filter(row => {
      return condList.every(c => {
        const rawCell = row[c.col] ?? '';
        const cellValue = String(rawCell).toLowerCase();
        
        switch (c.op) {
          case 'equals': return cellValue === c.strVal;
          case 'not_equals': return cellValue !== c.strVal;
          case 'contains': return cellValue.includes(c.strVal);
          case 'greater_than': {
            const numCell = parseFloat(cellValue);
            if (!isNaN(numCell) && !isNaN(c.numVal)) return numCell > c.numVal;
            return cellValue > c.strVal;
          }
          case 'less_than': {
            const numCell = parseFloat(cellValue);
            if (!isNaN(numCell) && !isNaN(c.numVal)) return numCell < c.numVal;
            return cellValue < c.strVal;
          }
          default: return true;
        }
      });
    });
  }, [rowData, conditions]);

  const generateAppsScript = () => {
    const condStr = JSON.stringify(conditions, null, 2);
    return `function sendEmails() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = sheet.getDataRange().getValues();
  
  if (data.length < 2) {
    Logger.log("No data found in the active sheet.");
    return;
  }
  
  const headers = data[0].map(h => String(h).trim());
  const rows = data.slice(1);
  
  const emailToTemplate = \`${emailTo.replace(/`/g, '\\`').replace(/\\$/g, '\\\\$')}\`;
  const emailSubjectTemplate = \`${emailSubject.replace(/`/g, '\\`').replace(/\\$/g, '\\\\$')}\`;
  const emailAttachmentTemplate = \`${emailAttachment.replace(/`/g, '\\`').replace(/\\$/g, '\\\\$')}\`;
  const emailBodyTemplate = \`${emailTemplate.replace(/`/g, '\\`').replace(/\\$/g, '\\\\$')}\`;
  
  const conditionsMap = ${condStr};
  const condKeys = Object.keys(conditionsMap);
  
  const preProcessedConds = condKeys.map(col => {
    const cond = conditionsMap[col];
    const isNum = cond.operator === 'greater_than' || cond.operator === 'less_than';
    return {
      colIdx: headers.indexOf(col),
      op: cond.operator,
      strVal: String(cond.value).toLowerCase(),
      numVal: isNum ? parseFloat(cond.value) : NaN
    };
  }).filter(c => c.colIdx !== -1);
  
  let emailsSent = 0;
  
  rows.forEach((row) => {
    let passes = true;
    for (let i = 0; i < preProcessedConds.length; i++) {
      const c = preProcessedConds[i];
      const cellValue = String(row[c.colIdx] || '').toLowerCase();
      
      switch (c.op) {
        case 'equals': if (cellValue !== c.strVal) passes = false; break;
        case 'not_equals': if (cellValue === c.strVal) passes = false; break;
        case 'contains': if (!cellValue.includes(c.strVal)) passes = false; break;
        case 'greater_than': {
          const numCell = parseFloat(cellValue);
          if (!isNaN(numCell) && !isNaN(c.numVal)) {
            if (!(numCell > c.numVal)) passes = false;
          } else {
            if (!(cellValue > c.strVal)) passes = false;
          }
          break;
        }
        case 'less_than': {
          const numCell = parseFloat(cellValue);
          if (!isNaN(numCell) && !isNaN(c.numVal)) {
            if (!(numCell < c.numVal)) passes = false;
          } else {
            if (!(cellValue < c.strVal)) passes = false;
          }
          break;
        }
      }
      if (!passes) break;
    }
    
    if (!passes) return;
    
    const replacer = (match, p1) => {
      const idx = headers.indexOf(p1.trim());
      return idx !== -1 ? String(row[idx] || '') : match;
    };
    
    const toRaw = emailToTemplate.replace(/\\{\\{\\s*([^{}]+)\\s*\\}\\}/g, replacer);
    const subject = emailSubjectTemplate.replace(/\\{\\{\\s*([^{}]+)\\s*\\}\\}/g, replacer);
    const attachmentLink = emailAttachmentTemplate.replace(/\\{\\{\\s*([^{}]+)\\s*\\}\\}/g, replacer);
    const body = emailBodyTemplate.replace(/\\{\\{\\s*([^{}]+)\\s*\\}\\}/g, replacer);
    
    const cleanTo = toRaw.split(/[\\s,;]+/).filter(e => e.trim().length > 0).join(',');
    
    let attachments = [];
    if (attachmentLink && attachmentLink.trim() !== "") {
      const rawTokens = attachmentLink.split(/[\\s,;]+/).filter(token => token.trim().length > 0);
      rawTokens.forEach(token => {
        let id = token;
        const urlMatch = token.match(/(?:\\/d\\/|id=)([-\\w]+)/);
        if (urlMatch) {
          id = urlMatch[1];
        } else {
          const idMatch = token.match(/[-\\w]{15,}/);
          if (idMatch) id = idMatch[0];
        }
        
        try {
          attachments.push(DriveApp.getFileById(id));
        } catch(e) {
          Logger.log("Failed to attach file: " + id + " - " + e.message);
        }
      });
    }
    
    if (cleanTo !== "") {
      try {
        const htmlFormattedBody = body.replace(/\\n/g, '<br>');
        
        const emailOpts = {
          to: cleanTo,
          subject: subject,
          body: body,
          htmlBody: htmlFormattedBody
        };
        
        if (attachments.length > 0) {
          emailOpts.attachments = attachments;
        }
        
        MailApp.sendEmail(emailOpts);
        
        Logger.log("Sent email to: " + cleanTo);
        emailsSent++;
        Utilities.sleep(1500); 
      } catch (err) {
        Logger.log("Error sending email to " + cleanTo + ": " + err.message);
      }
    }
  });
  
  Logger.log("Finished processing. Total emails sent: " + emailsSent);
}`;
  };

  const handleRunPreview = () => {
    if (filteredData.length === 0 || (!emailTemplate.trim() && !emailSubject.trim() && !emailTo.trim())) {
      setPreviews([]);
      return;
    }
    
    // O(k) Fisher-Yates random selection for high performance on large datasets
    const selected = [];
    const pool = [...filteredData];
    const n = Math.min(5, pool.length);
    
    for (let i = 0; i < n; i++) {
      const randIdx = Math.floor(Math.random() * pool.length);
      selected.push(pool[randIdx]);
      pool[randIdx] = pool[pool.length - 1]; // Swap with last element
      pool.pop(); // Remove last element
    }
    
    // Fast regex template replacement
    const replaceVars = (template: string, row: any) => {
      return template.replace(/\{\{\s*([^{}]+)\s*\}\}/g, (match, colName) => {
        return String(row[colName] ?? match);
      });
    };
    
    const generated = selected.map(row => {
      return {
        to: replaceVars(emailTo, row),
        subject: replaceVars(emailSubject, row),
        body: replaceVars(emailTemplate, row)
      };
    });
    
    setPreviews(generated);
  };

  const openSimModal = () => {
    setSimCode(generateAppsScript());
    setSimResult(null);
    setIsSimModalOpen(true);
  };
  
  const handleRunSim = () => {
    // 1. O(k) Random selection of 5 rows
    const selected: Record<string, any>[] = [];
    const pool = [...filteredData];
    const n = Math.min(5, pool.length);
    for (let i = 0; i < n; i++) {
      const randIdx = Math.floor(Math.random() * pool.length);
      selected.push(pool[randIdx]);
      pool[randIdx] = pool[pool.length - 1];
      pool.pop();
    }
    
    const logs: string[] = [];
    const emails: any[] = [];
    
    // 2. Mock Google Apps Script Native Objects
    const mockSpreadsheetApp = {
      getActiveSpreadsheet: () => ({
        getActiveSheet: () => ({
          getDataRange: () => ({
            getValues: () => {
              const data: any[][] = [columns];
              selected.forEach(row => {
                data.push(columns.map(h => row[h] !== undefined ? row[h] : ''));
              });
              return data;
            }
          })
        })
      })
    };
    
    const mockMailApp = {
      sendEmail: (params: any) => emails.push(params)
    };
    
    const mockLogger = {
      log: (msg: any) => logs.push(String(msg))
    };
    
    const mockUtilities = {
      sleep: () => {} // Instant execution for preview
    };
    
    const mockDriveApp = {
      getFileById: (id: string) => ({ id, name: "MockFile_" + id.substring(0, 8) + ".pdf" })
    };

    try {
      // 3. Inject mock environment into user's string code
      const runner = new Function(
        'SpreadsheetApp', 'MailApp', 'Logger', 'Utilities', 'DriveApp',
        simCode + '\n\nif (typeof sendEmails === "function") sendEmails();'
      );
      
      runner(mockSpreadsheetApp, mockMailApp, mockLogger, mockUtilities, mockDriveApp);
      setSimResult({ success: true, emails, logs });
    } catch (err: any) {
      setSimResult({ success: false, emails: [], logs: logs, error: err.message });
    }
  };
  const [tempCondition, setTempCondition] = useState<Condition>({ operator: 'equals', value: '' });
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workbookRef = useRef<XLSX.WorkBook | null>(null);

  const operatorLabels: Record<string, string> = {
    equals: '=',
    not_equals: '!=',
    greater_than: '>',
    less_than: '<',
    contains: 'Contains',
  };

  const handleAddCondition = (col: string) => {
    setEditingCondition(col);
    setTempCondition(conditions[col] || { operator: 'equals', value: '' });
  };

  const handleSaveCondition = (col: string) => {
    if (tempCondition.value.trim() === '') {
      handleRemoveCondition(col);
      return;
    }
    setConditions(prev => ({ ...prev, [col]: tempCondition }));
    setEditingCondition(null);
  };

  const handleRemoveCondition = (col: string) => {
    setConditions(prev => {
      const next = { ...prev };
      delete next[col];
      return next;
    });
    setEditingCondition(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const extractColumns = (workbook: XLSX.WorkBook, sheetName: string) => {
    try {
      const worksheet = workbook.Sheets[sheetName];
      const rawData = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1, defval: '' });
      
      if (rawData.length > 0) {
        const headers = rawData[0].map(h => String(h));
        const validHeaders = headers.filter(h => h !== undefined && h !== null && h !== '');
        
        if (validHeaders.length > 0) {
          setColumns(validHeaders);
          setError('');
          
          const rows = rawData.slice(1).map(row => {
            const obj: Record<string, any> = {};
            headers.forEach((h, i) => {
              if (h) obj[h] = row[i];
            });
            return obj;
          });
          
          const nonEmptyRows = rows.filter(row => Object.values(row).some(v => v !== ''));
          setRowData(nonEmptyRows);
        } else {
          setError(`Could not find any columns in the first row of sheet "${sheetName}".`);
          setColumns([]);
          setRowData([]);
        }
      } else {
        setError(`Sheet "${sheetName}" appears to be empty.`);
        setColumns([]);
        setRowData([]);
      }
    } catch (err) {
      console.error("Error extracting columns:", err);
      setError(`Failed to extract columns from sheet "${sheetName}".`);
      setColumns([]);
      setRowData([]);
    }
  };

  const processFile = (file: File) => {
    setError('');
    
    // Check if file is excel
    const isExcel = file.name.match(/\.(xlsx|xls|csv)$/i);
    if (!isExcel) {
      setError('Please upload a valid Excel or CSV file.');
      return;
    }

    setFileName(file.name);
    setIsParsing(true);

    // setTimeout allows the browser to paint the loading state before heavy parsing blocks the thread
    setTimeout(() => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: 'array' });
          
          workbookRef.current = workbook;
          
          if (workbook.SheetNames.length > 0) {
            setSheets(workbook.SheetNames);
            const firstSheet = workbook.SheetNames[0];
            setSelectedSheet(firstSheet);
            extractColumns(workbook, firstSheet);
          } else {
            setError('The workbook does not contain any sheets.');
            setSheets([]);
            setColumns([]);
          }
        } catch (err) {
          console.error("Error parsing file:", err);
          setError('Failed to parse the file. It might be corrupted.');
          setSheets([]);
          setColumns([]);
        } finally {
          setIsParsing(false);
        }
      };
  
      reader.onerror = () => {
        setError('Failed to read the file.');
        setSheets([]);
        setColumns([]);
        setIsParsing(false);
      };
  
      reader.readAsArrayBuffer(file);
    }, 50);
  };

  const handleSheetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const sheetName = e.target.value;
    setSelectedSheet(sheetName);
    if (workbookRef.current) {
      extractColumns(workbookRef.current, sheetName);
    }
  };

  const resetForm = () => {
    setColumns([]);
    setSheets([]);
    setSelectedSheet('');
    setConditions({});
    setEditingCondition(null);
    setRowData([]);
    setViewMode('json');
    setIsDataExpanded(false);
    setEmailTemplate('');
    setEmailTo('');
    setEmailSubject('');
    setPreviews([]);
    setShowScript(false);
    setCopied(false);
    setFileName('');
    setError('');
    workbookRef.current = null;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <main>
      <div className="main-layout">
        <div className="left-column">
          <div className="glass-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <div style={{ 
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            padding: '0.75rem', 
            borderRadius: '12px',
            boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <FileSpreadsheet color="white" size={32} strokeWidth={2.5} />
          </div>
          <div>
            <h1 style={{ marginBottom: '0.25rem', fontSize: '1.75rem' }}>AutoSheets Mailer</h1>
            <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--text-muted)' }}>Visual email automation builder for Excel & CSV</p>
          </div>
        </div>

        {!fileName ? (
          <div 
            className={`upload-area ${isDragging ? 'drag-active' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isParsing ? (
              <>
                <RefreshCw className="upload-icon animate-spin" />
                <div>
                  <p className="upload-text">Parsing spreadsheet...</p>
                  <p className="upload-subtext">This might take a moment for large files</p>
                </div>
              </>
            ) : (
              <>
                <UploadCloud className="upload-icon" />
                <div>
                  <p className="upload-text">Click to upload or drag and drop</p>
                  <p className="upload-subtext">XLSX, XLS, or CSV (max. 10MB)</p>
                </div>
                <input 
                  type="file" 
                  accept=".xlsx, .xls, .csv" 
                  onChange={handleFileUpload}
                  ref={fileInputRef}
                  title="Upload Excel File"
                  disabled={isParsing}
                />
              </>
            )}
          </div>
        ) : (
          <div className="results-container">
            <div className="results-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <FileSpreadsheet style={{ color: 'var(--primary)' }} />
                <div>
                  <h2 className="results-title">{fileName}</h2>
                  <span className="badge">{columns.length} Columns Found</span>
                </div>
              </div>
              <button className="reset-btn" onClick={resetForm} title="Upload another file">
                <RefreshCw size={16} />
                <span>Reset</span>
              </button>
            </div>
            
            {sheets.length > 0 && (
              <div className="sheet-selector-container">
                <label htmlFor="sheet-select" className="sheet-selector-label">Select Sheet:</label>
                <select 
                  id="sheet-select" 
                  className="sheet-select" 
                  value={selectedSheet} 
                  onChange={handleSheetChange}
                >
                  {sheets.map(sheet => (
                    <option key={sheet} value={sheet}>{sheet}</option>
                  ))}
                </select>
              </div>
            )}
            
            <ul className="columns-list">
              {columns.map((col, idx) => (
                <li key={idx} className="column-item-container">
                  <div className="column-item">
                    <div 
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: 0, cursor: 'pointer' }}
                      onClick={() => handleCopyBadge(col)}
                      title="Tap to copy variable"
                    >
                      <div 
                        className="drag-handle" 
                        draggable 
                        onDragStart={(e) => {
                          e.stopPropagation();
                          e.dataTransfer.setData('text/plain', `{{${col}}}`);
                        }}
                        title="Drag to insert into email"
                      >
                        <GripVertical size={16} />
                      </div>
                      <LayoutList className="column-icon" />
                      <span className="column-name">
                        {col} {copiedBadge === col && <span style={{ color: '#10b981', fontSize: '0.75rem', marginLeft: '0.25rem', fontWeight: 600 }}>(Copied!)</span>}
                      </span>
                    </div>
                    
                    {!conditions[col] && editingCondition !== col && (
                      <button className="icon-btn" onClick={() => handleAddCondition(col)} title="Add Condition">
                        <Filter size={14} />
                        <span style={{ fontSize: '0.8rem' }}>Filter</span>
                      </button>
                    )}

                    {conditions[col] && editingCondition !== col && (
                      <div className="condition-badge" onClick={() => handleAddCondition(col)} title="Edit Condition">
                        <span className="condition-op">{operatorLabels[conditions[col].operator]}</span>
                        <span className="condition-val">"{conditions[col].value}"</span>
                      </div>
                    )}
                  </div>
                  
                  {editingCondition === col && (
                    <div className="condition-editor">
                      <select 
                        className="condition-select"
                        value={tempCondition.operator}
                        onChange={(e) => setTempCondition({...tempCondition, operator: e.target.value})}
                      >
                        <option value="equals">Equals (=)</option>
                        <option value="not_equals">Not Equals (!=)</option>
                        <option value="greater_than">Greater Than (&gt;)</option>
                        <option value="less_than">Less Than (&lt;)</option>
                        <option value="contains">Contains</option>
                      </select>
                      <input 
                        type="text" 
                        className="condition-input"
                        placeholder="Value..." 
                        value={tempCondition.value}
                        onChange={(e) => setTempCondition({...tempCondition, value: e.target.value})}
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveCondition(col);
                          if (e.key === 'Escape') setEditingCondition(null);
                        }}
                      />
                      <button className="icon-btn success" onClick={() => handleSaveCondition(col)} title="Save">
                        <Check size={16} />
                      </button>
                      <button className="icon-btn danger" onClick={() => handleRemoveCondition(col)} title="Remove">
                        <Trash2 size={16} />
                      </button>
                      <button className="icon-btn secondary" onClick={() => setEditingCondition(null)} title="Cancel">
                        <X size={16} />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <div className="error-message">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {fileName && rowData.length > 0 && (
        <div className="glass-card table-card">
          <div className="table-header-info">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <h2 className="results-title">Data Preview</h2>
              <span className="badge">Showing {filteredData.length} of {rowData.length} rows</span>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div className="view-toggle">
                <button 
                  className={viewMode === 'table' ? 'active' : ''} 
                  onClick={() => setViewMode('table')}
                >
                  <TableProperties size={14} /> Table
                </button>
                <button 
                  className={viewMode === 'json' ? 'active' : ''} 
                  onClick={() => setViewMode('json')}
                >
                  <Code size={14} /> JSON
                </button>
              </div>
              <button 
                className="icon-btn" 
                onClick={() => setIsDataExpanded(!isDataExpanded)}
                title={isDataExpanded ? "Collapse" : "Expand"}
              >
                {isDataExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </button>
            </div>
          </div>
          
          {isDataExpanded && (
            <>
              {viewMode === 'table' ? (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {columns.map(col => (
                          <th key={col}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredData.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {columns.map(col => (
                            <td key={col}>{row[col] !== undefined && row[col] !== null ? String(row[col]) : ''}</td>
                          ))}
                        </tr>
                      ))}
                      {filteredData.length === 0 && (
                        <tr>
                          <td colSpan={columns.length} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                            No rows match the current filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <pre className="json-view">
                  {JSON.stringify(filteredData, null, 2)}
                </pre>
              )}
            </>
          )}
        </div>
      )}
      </div>

      {fileName && rowData.length > 0 && (
        <div className="right-column">
          <div className="glass-card editor-card">
          <div className="results-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Mail style={{ color: 'var(--primary)' }} />
              <div>
                <h2 className="results-title">Email Template Builder</h2>
                <span className="badge">Drag columns here</span>
              </div>
            </div>
          </div>
          
          <div className="editor-container">
            <div className="input-group">
              <label>To:</label>
              <input 
                type="text" 
                className="email-input" 
                placeholder="e.g. {{Email}} or fixed@email.com"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
              />
            </div>
            
            <div className="input-group">
              <label>Subject:</label>
              <input 
                type="text" 
                className="email-input" 
                placeholder="e.g. Important update for {{Name}}"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
              />
            </div>
            
            <div className="input-group">
              <label>Attachment (Drive URL or ID):</label>
              <input 
                type="text" 
                className="email-input" 
                placeholder="e.g. https://drive... or 1BxiMVs... or {{Column}}"
                value={emailAttachment}
                onChange={(e) => setEmailAttachment(e.target.value)}
              />
            </div>

            <textarea
              className="email-textarea"
              placeholder="Write your email template here...&#10;&#10;Drag columns or tap them to insert variables like {{Name}}."
              value={emailTemplate}
              onChange={(e) => setEmailTemplate(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
              <button className="run-btn" style={{ flex: '1 1 auto' }} onClick={handleRunPreview}>
                <Play size={16} /> Preview 5 Random Rows
              </button>
              
              <button className="run-btn" style={{ background: '#10b981', flex: '1 1 auto' }} onClick={() => setShowScript(!showScript)}>
                <Code2 size={16} /> {showScript ? 'Hide Apps Script' : 'Generate Apps Script'}
              </button>
              
              <button className="run-btn" style={{ background: '#8b5cf6' }} onClick={openSimModal}>
                <Terminal size={16} /> Preview Apps Script
              </button>
            </div>
          </div>

          {showScript && (
            <div className="script-container" style={{ marginTop: '1.5rem', background: '#1e1e1e', borderRadius: '8px', padding: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', color: '#fff' }}>Google Apps Script (code.gs)</h3>
                <button 
                  className="icon-btn" 
                  onClick={() => {
                    navigator.clipboard.writeText(generateAppsScript());
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }} 
                  style={{ background: 'var(--primary)', color: 'white', padding: '0.4rem 0.75rem', opacity: 1 }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied!' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="json-view" style={{ margin: 0, padding: 0 }}>
                {generateAppsScript()}
              </pre>
            </div>
          )}

          {previews.length > 0 && (
            <div className="previews-container">
              <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Generated Previews</h3>
              {previews.map((preview, i) => (
                <div key={i} className="preview-item">
                  <div className="preview-header">Preview {i + 1}</div>
                  <div className="preview-meta">
                    <div><strong>To:-</strong> {preview.to || <span style={{ color: 'var(--text-muted)' }}>(Empty)</span>}</div>
                    <div><strong>Subject:-</strong> {preview.subject || <span style={{ color: 'var(--text-muted)' }}>(Empty)</span>}</div>
                  </div>
                  <div className="preview-divider"></div>
                  <div style={{ marginBottom: '0.5rem' }}><strong>Body:-</strong></div>
                  <div className="preview-content">{preview.body || <span style={{ color: 'var(--text-muted)' }}>(Empty body)</span>}</div>
                </div>
              ))}
            </div>
          )}
        </div>
        </div>
      )}
      </div>

      {isSimModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <Terminal style={{ color: '#8b5cf6' }} size={24} />
                <h2 className="results-title" style={{ margin: 0 }}>Apps Script Simulator</h2>
              </div>
              <button className="icon-btn" onClick={() => setIsSimModalOpen(false)}>
                <X size={24} />
              </button>
            </div>
            
            <div className="modal-body">
              <div className="modal-left">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1rem', margin: 0 }}>Edit code.gs</h3>
                  <button className="run-btn" style={{ padding: '0.5rem 1rem', background: '#10b981' }} onClick={handleRunSim}>
                    <Play size={14} /> Run Simulator
                  </button>
                </div>
                <textarea 
                  className="code-editor"
                  value={simCode}
                  onChange={e => setSimCode(e.target.value)}
                  spellCheck="false"
                />
              </div>
              
              <div className="modal-right">
                <h3 style={{ fontSize: '1rem', marginBottom: '1rem', marginTop: 0 }}>Simulator Output</h3>
                
                {simResult?.error && (
                  <div className="error-message">
                    <AlertCircle size={18} />
                    <span><strong>Execution Error:</strong> {simResult.error}</span>
                  </div>
                )}
                
                {simResult?.emails && simResult.emails.map((preview, i) => (
                  <div key={i} className="preview-item" style={{ marginBottom: '1rem' }}>
                    <div className="preview-header">Simulated Email {i + 1}</div>
                    <div className="preview-meta">
                      <div><strong>To:-</strong> {preview.to}</div>
                      <div><strong>Subject:-</strong> {preview.subject}</div>
                    </div>
                    <div className="preview-divider"></div>
                    {preview.attachments && preview.attachments.length > 0 && (
                      <div style={{ marginBottom: '0.5rem', fontSize: '0.9rem', color: '#10b981' }}>
                        <strong>Attachments:-</strong> {preview.attachments.map((a: any) => a.name).join(', ')}
                      </div>
                    )}
                    <div style={{ marginBottom: '0.5rem' }}><strong>Body:-</strong></div>
                    {preview.htmlBody ? (
                      <div className="preview-content" dangerouslySetInnerHTML={{ __html: preview.htmlBody }}></div>
                    ) : (
                      <div className="preview-content">{preview.body}</div>
                    )}
                  </div>
                ))}
                
                {simResult?.logs && simResult.logs.length > 0 && (
                  <div className="log-panel">
                    <div style={{ color: '#fff', marginBottom: '0.5rem', fontWeight: 600 }}>Logger.log()</div>
                    {simResult.logs.map((log, i) => (
                      <div key={i}>&gt; {log}</div>
                    ))}
                  </div>
                )}
                
                {!simResult && (
                  <div style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '2rem' }}>
                    Click "Run Simulator" to execute the Apps Script code on the left using 5 random rows from your filtered data.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
