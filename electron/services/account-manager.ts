/**
 * Account Manager Service
 * 
 * Manages cash and bank account balances with dynamic updates
 * and reconciliation capabilities.
 */

import { initializeDatabase } from './database';
import { createUnifiedTransaction } from './finance-database';
import crypto from 'crypto';
import type { AccountBalance, UnifiedTransaction } from '../../src/types/finance';

// ============================================
// Account Balance Management
// ============================================

export class AccountManager {
  /**
   * Get current account balances
   */
  static getBalances(): AccountBalance {
    const database = initializeDatabase();
    const cashRow = database.prepare('SELECT balance, updatedAt FROM accounts WHERE id = ?').get('cash') as { balance: number; updatedAt: string } | undefined;
    const bankRow = database.prepare('SELECT balance, updatedAt FROM accounts WHERE id = ?').get('bank') as { balance: number; updatedAt: string } | undefined;
    
    return {
      cash: cashRow?.balance || 0,
      bank: bankRow?.balance || 0,
      lastUpdated: Math.max(cashRow?.updatedAt || '', bankRow?.updatedAt || '') || new Date().toISOString(),
    };
  }

  /**
   * Update account balance with transaction logging
   */
  static updateBalance(
    account: 'cash' | 'bank',
    amount: number,
    type: 'credit' | 'debit',
    description: string,
    referenceId?: string,
    notes?: string
  ): void {
    const database = initializeDatabase();
    const now = new Date().toISOString();
    
    // Get current balance
    const currentBalance = database.prepare('SELECT balance FROM accounts WHERE id = ?').get(account) as { balance: number } | undefined;
    const newBalance = (currentBalance?.balance || 0) + (type === 'credit' ? amount : -amount);
    
    // Update account balance
    database.prepare('UPDATE accounts SET balance = ?, updatedAt = ? WHERE id = ?').run(newBalance, now, account);
    
    // Create unified transaction for audit trail
    createUnifiedTransaction({
      type: 'revenue', // This will be overridden by caller for other types
      amount: Math.abs(amount),
      date: now,
      account,
      referenceId,
      description,
      notes,
    });
  }

  /**
   * Transfer money between accounts
   */
  static transferBetweenAccounts(
    fromAccount: 'cash' | 'bank',
    toAccount: 'cash' | 'bank',
    amount: number,
    description: string,
    notes?: string
  ): void {
    if (fromAccount === toAccount) {
      throw new Error('Cannot transfer to the same account');
    }

    const database = initializeDatabase();
    const now = new Date().toISOString();
    
    // Get current balances
    const fromBalance = database.prepare('SELECT balance FROM accounts WHERE id = ?').get(fromAccount) as { balance: number } | undefined;
    const toBalance = database.prepare('SELECT balance FROM accounts WHERE id = ?').get(toAccount) as { balance: number } | undefined;
    
    if (!fromBalance || fromBalance.balance < amount) {
      throw new Error('Insufficient balance for transfer');
    }
    
    // Update balances in transaction
    const updateTransaction = database.transaction(() => {
      // Debit from source account
      database.prepare('UPDATE accounts SET balance = ?, updatedAt = ? WHERE id = ?')
        .run((fromBalance.balance || 0) - amount, now, fromAccount);
      
      // Credit to destination account
      database.prepare('UPDATE accounts SET balance = ?, updatedAt = ? WHERE id = ?')
        .run((toBalance?.balance || 0) + amount, now, toAccount);
    });
    
    updateTransaction();
    
    // Create audit trail for both sides
    const transferId = crypto.randomUUID();
    
    createUnifiedTransaction({
      type: 'expense', // Debit from source
      amount,
      date: now,
      account: fromAccount,
      referenceId: transferId,
      description: `Transfer to ${toAccount}: ${description}`,
      notes,
    });
    
    createUnifiedTransaction({
      type: 'revenue', // Credit to destination
      amount,
      date: now,
      account: toAccount,
      referenceId: transferId,
      description: `Transfer from ${fromAccount}: ${description}`,
      notes,
    });
  }

  /**
   * Reconcile account balances by recalculating from all transactions
   */
  static reconcileBalances(): { 
    before: AccountBalance; 
    after: AccountBalance; 
    differences: { cash: number; bank: number } 
  } {
    const database = initializeDatabase();
    const now = new Date().toISOString();
    
    // Get current balances
    const beforeBalances = this.getBalances();
    
    // Calculate balances from unified transactions
    const transactions = database.prepare(`
      SELECT account, type, amount FROM unified_transactions 
      ORDER BY createdAt ASC
    `).all() as Array<{ account: 'cash' | 'bank'; type: string; amount: number }>;
    
    let cashBalance = 0;
    let bankBalance = 0;
    
    for (const transaction of transactions) {
      const amount = transaction.type === 'revenue' ? transaction.amount : -transaction.amount;
      
      if (transaction.account === 'cash') {
        cashBalance += amount;
      } else if (transaction.account === 'bank') {
        bankBalance += amount;
      }
    }
    
    // Update accounts with reconciled balances
    database.prepare('UPDATE accounts SET balance = ?, updatedAt = ? WHERE id = ?').run(cashBalance, now, 'cash');
    database.prepare('UPDATE accounts SET balance = ?, updatedAt = ? WHERE id = ?').run(bankBalance, now, 'bank');
    
    const afterBalances: AccountBalance = {
      cash: cashBalance,
      bank: bankBalance,
      lastUpdated: now,
    };
    
    return {
      before: beforeBalances,
      after: afterBalances,
      differences: {
        cash: afterBalances.cash - beforeBalances.cash,
        bank: afterBalances.bank - beforeBalances.bank,
      },
    };
  }

  /**
   * Get account transaction history
   */
  static getAccountHistory(
    account?: 'cash' | 'bank',
    limit?: number
  ): Array<UnifiedTransaction> {
    const database = initializeDatabase();
    
    let query = 'SELECT * FROM unified_transactions WHERE 1=1';
    const params: any[] = [];
    
    if (account) {
      query += ' AND account = ?';
      params.push(account);
    }
    
    query += ' ORDER BY createdAt DESC';
    
    if (limit) {
      query += ' LIMIT ?';
      params.push(limit);
    }
    
    const rows = database.prepare(query).all(...params) as Array<{
      id: string; type: string; amount: number; category: string | null; date: string; account: string;
      referenceId: string | null; description: string; notes: string | null; createdAt: string; updatedAt: string;
    }>;
    
    return rows.map(row => ({
      id: row.id,
      type: row.type as UnifiedTransaction['type'],
      amount: row.amount,
      category: row.category || undefined,
      date: row.date,
      account: row.account as 'cash' | 'bank',
      referenceId: row.referenceId || undefined,
      description: row.description,
      notes: row.notes || undefined,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
  }

  /**
   * Validate account balance integrity
   */
  static validateBalanceIntegrity(): {
    isValid: boolean;
    errors: string[];
    suggestions: string[];
  } {
    const errors: string[] = [];
    const suggestions: string[] = [];
    
    try {
      const balances = this.getBalances();
      
      // Check for negative balances
      if (balances.cash < 0) {
        errors.push(`Cash account has negative balance: ${balances.cash}`);
        suggestions.push('Review cash transactions and correct any errors');
      }
      
      if (balances.bank < 0) {
        errors.push(`Bank account has negative balance: ${balances.bank}`);
        suggestions.push('Review bank transactions and correct any errors');
      }
      
      // Check for extremely large balances (potential data corruption)
      const maxReasonableBalance = 1000000000; // 1 billion
      if (balances.cash > maxReasonableBalance) {
        errors.push(`Cash balance seems unreasonably high: ${balances.cash}`);
        suggestions.push('Consider running balance reconciliation');
      }
      
      if (balances.bank > maxReasonableBalance) {
        errors.push(`Bank balance seems unreasonably high: ${balances.bank}`);
        suggestions.push('Consider running balance reconciliation');
      }
      
      return {
        isValid: errors.length === 0,
        errors,
        suggestions,
      };
    } catch (error) {
      return {
        isValid: false,
        errors: [`Failed to validate balances: ${error}`],
        suggestions: ['Check database integrity and try again'],
      };
    }
  }
}

// Export for use in other modules
export default AccountManager;