-- MySQL dump 10.13  Distrib 8.3.0, for Win64 (x86_64)
--
-- Host: localhost    Database: app_finance_db
-- ------------------------------------------------------
-- Server version	8.3.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `alerts`
--

DROP TABLE IF EXISTS `alerts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `alerts` (
  `alert_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `alert_type` enum('budget_warning','anomaly','goal_reminder','goal_achieved','investment_maturity','savings_reminder','system') COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_read` tinyint(1) DEFAULT '0',
  `is_deleted` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `read_at` timestamp NULL DEFAULT NULL,
  `sent_at` timestamp NULL DEFAULT NULL COMMENT 'Date d envoi de l alerte par email (NULL = non envoyée)',
  `reference_id` int DEFAULT NULL COMMENT 'ID de references (ex:investment_id, goal_id)',
  PRIMARY KEY (`alert_id`),
  KEY `idx_user_read` (`user_id`,`is_read`),
  KEY `idx_user_deleted` (`user_id`,`is_deleted`),
  KEY `idx_created_at` (`created_at`),
  KEY `idx_type` (`alert_type`),
  CONSTRAINT `alerts_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `before_update_alerts_read_at` BEFORE UPDATE ON `alerts` FOR EACH ROW BEGIN
    -- ----------------------------------------------------------
    -- Si is_read passe de FALSE à TRUE (nouvelle lecture)
    --   OLD.is_read = ancienne valeur
    --   NEW.is_read = nouvelle valeur
    --   Si nouvelle = TRUE et ancienne = FALSE, on met read_at
    -- ----------------------------------------------------------
    IF NEW.is_read = TRUE AND OLD.is_read = FALSE THEN
        SET NEW.read_at = CURRENT_TIMESTAMP;
    END IF;
    
    -- ----------------------------------------------------------
    -- Si is_read passe de TRUE à FALSE (réouverture ?)
    --   On remet read_at à NULL (cas rare)
    -- ----------------------------------------------------------
    IF NEW.is_read = FALSE AND OLD.is_read = TRUE THEN
        SET NEW.read_at = NULL;
    END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Temporary view structure for view `anomalies_active_view`
--

DROP TABLE IF EXISTS `anomalies_active_view`;
/*!50001 DROP VIEW IF EXISTS `anomalies_active_view`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `anomalies_active_view` AS SELECT 
 1 AS `trans_id`,
 1 AS `user_id`,
 1 AS `transaction_type`,
 1 AS `reference_id`,
 1 AS `amount`,
 1 AS `transaction_date`,
 1 AS `description`,
 1 AS `location`,
 1 AS `is_anomaly`,
 1 AS `anomaly_reason`,
 1 AS `transaction_created_at`,
 1 AS `category_name`,
 1 AS `days_since_transaction`,
 1 AS `severity`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `audit_log`
--

DROP TABLE IF EXISTS `audit_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_log` (
  `audit_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Utilisateur ayant fait la modification (NULL = système)',
  `user_ip` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Adresse IP de l utilisateur',
  `user_agent` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'User-Agent du navigateur',
  `table_name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Nom de la table modifiée',
  `record_id` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'ID de l enregistrement modifié',
  `action` enum('INSERT','UPDATE','DELETE') COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Type d action',
  `old_value` json DEFAULT NULL COMMENT 'Ancienne valeur (au format JSON)',
  `new_value` json DEFAULT NULL COMMENT 'Nouvelle valeur (au format JSON)',
  `changed_columns` json DEFAULT NULL COMMENT 'Liste des colonnes modifiées',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Date de l action',
  PRIMARY KEY (`audit_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_table_record` (`table_name`,`record_id`),
  KEY `idx_action` (`action`),
  KEY `idx_created_at` (`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Table d audit pour tracer toutes les modifications sensibles';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `budget_rules`
--

DROP TABLE IF EXISTS `budget_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `budget_rules` (
  `rule_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` int NOT NULL,
  `max_amount` decimal(12,2) NOT NULL,
  `period` enum('daily','weekly','monthly','yearly') COLLATE utf8mb4_unicode_ci DEFAULT 'monthly',
  `action_on_exceed` enum('warn','block','log') COLLATE utf8mb4_unicode_ci DEFAULT 'warn',
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`rule_id`),
  KEY `category_id` (`category_id`),
  KEY `idx_user_category` (`user_id`,`category_id`),
  KEY `idx_user_active` (`user_id`,`is_active`),
  CONSTRAINT `budget_rules_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `budget_rules_ibfk_2` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`) ON DELETE CASCADE,
  CONSTRAINT `budget_rules_chk_1` CHECK ((`max_amount` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `audit_budget_rules_insert` AFTER INSERT ON `budget_rules` FOR EACH ROW BEGIN
    INSERT INTO audit_log (
        user_id, user_ip, user_agent, table_name, record_id, action, new_value
    ) VALUES (
        NEW.user_id,
        get_current_user_ip(),
        get_current_user_agent(),
        'budget_rules',
        NEW.rule_id,
        'INSERT',
        JSON_OBJECT(
            'category_id', NEW.category_id,
            'max_amount', NEW.max_amount,
            'period', NEW.period,
            'action_on_exceed', NEW.action_on_exceed
        )
    );
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Temporary view structure for view `cashflow_view`
--

DROP TABLE IF EXISTS `cashflow_view`;
/*!50001 DROP VIEW IF EXISTS `cashflow_view`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `cashflow_view` AS SELECT 
 1 AS `user_id`,
 1 AS `month`,
 1 AS `total_inflows`,
 1 AS `total_outflows`,
 1 AS `net_cashflow`,
 1 AS `savings_rate_percent`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `category_id` int NOT NULL AUTO_INCREMENT,
  `category_name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_type` enum('expense','income') COLLATE utf8mb4_unicode_ci DEFAULT 'expense',
  `default_budget_percent` decimal(5,2) DEFAULT NULL,
  `icon_name` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'default-icon',
  `is_system` tinyint(1) DEFAULT '1',
  `parent_category_id` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`category_id`),
  UNIQUE KEY `category_name` (`category_name`),
  KEY `idx_category_type` (`category_type`),
  KEY `idx_parent_category` (`parent_category_id`),
  CONSTRAINT `categories_ibfk_1` FOREIGN KEY (`parent_category_id`) REFERENCES `categories` (`category_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `email_queue`
--

DROP TABLE IF EXISTS `email_queue`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_queue` (
  `queue_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `to_email` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `subject` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `body` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('pending','sent','failed') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `sent_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`queue_id`),
  KEY `idx_status` (`status`),
  KEY `idx_created_at` (`created_at`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `email_queue_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='File d attente pour l envoi d emails asynchrone';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `expense_attachments`
--

DROP TABLE IF EXISTS `expense_attachments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `expense_attachments` (
  `attachment_id` int NOT NULL AUTO_INCREMENT,
  `expense_id` int NOT NULL,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `file_path` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `file_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `file_size` int NOT NULL,
  `file_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `uploaded_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `is_deleted` tinyint(1) DEFAULT '0',
  PRIMARY KEY (`attachment_id`),
  KEY `idx_expense_id` (`expense_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_uploaded_at` (`uploaded_at`),
  KEY `idx_is_deleted` (`is_deleted`),
  CONSTRAINT `expense_attachments_ibfk_1` FOREIGN KEY (`expense_id`) REFERENCES `expenses` (`expense_id`) ON DELETE CASCADE,
  CONSTRAINT `expense_attachments_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Temporary view structure for view `expense_vs_budget_view`
--

DROP TABLE IF EXISTS `expense_vs_budget_view`;
/*!50001 DROP VIEW IF EXISTS `expense_vs_budget_view`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `expense_vs_budget_view` AS SELECT 
 1 AS `user_id`,
 1 AS `category_id`,
 1 AS `category_name`,
 1 AS `budget_percent`,
 1 AS `actually_spent`,
 1 AS `budget_recommended`,
 1 AS `budget_gap`,
 1 AS `status`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `expenses`
--

DROP TABLE IF EXISTS `expenses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `expenses` (
  `expense_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` int NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `expense_date` date NOT NULL,
  `location` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_method` enum('cash','card','transfer','other') COLLATE utf8mb4_unicode_ci DEFAULT 'card',
  `is_recurring` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `encrypt_description` blob COMMENT 'Description chiffrée (AES-256)',
  PRIMARY KEY (`expense_id`),
  KEY `idx_user_date` (`user_id`,`expense_date`),
  KEY `idx_user_recurring` (`user_id`,`is_recurring`),
  KEY `idx_category` (`category_id`),
  KEY `idx_amount` (`amount`),
  CONSTRAINT `expenses_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `expenses_ibfk_2` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`) ON DELETE RESTRICT,
  CONSTRAINT `expenses_chk_1` CHECK ((`amount` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=44 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `before_insert_expenses_check_budget` BEFORE INSERT ON `expenses` FOR EACH ROW BEGIN
    -- ----------------------------------------------------------
    -- Déclaration des variables locales
    --   v_rule_max_amount : montant maximum autorisé par la règle
    --   v_rule_action     : action à prendre (warn, block, log)
    --   v_already_spent   : total déjà dépensé sur la période
    --   v_period_start    : date de début de la période
    --   v_period_end      : date de fin de la période
    --   v_rule_period     : période de la règle (daily, weekly, etc.)
    -- ----------------------------------------------------------
    DECLARE v_rule_max_amount DECIMAL(12,2);
    DECLARE v_rule_action ENUM('warn', 'block', 'log');
    DECLARE v_already_spent DECIMAL(12,2);
    DECLARE v_period_start DATE;
    DECLARE v_period_end DATE;
    DECLARE v_rule_period ENUM('daily', 'weekly', 'monthly', 'yearly');
    
    -- ----------------------------------------------------------
    -- Récupérer la règle active pour cette catégorie et cet utilisateur
    --   WHERE : user_id correspond, category_id correspond, is_active = TRUE
    --   Si aucune ligne trouvée, les variables restent NULL
    -- ----------------------------------------------------------
    SELECT max_amount, action_on_exceed, period
    INTO v_rule_max_amount, v_rule_action, v_rule_period
    FROM budget_rules
    WHERE user_id = NEW.user_id
      AND category_id = NEW.category_id
      AND is_active = TRUE;
    
    -- ----------------------------------------------------------
    -- Si une règle existe (v_rule_max_amount n'est PAS NULL)
    -- ----------------------------------------------------------
    IF v_rule_max_amount IS NOT NULL THEN
        
        -- ------------------------------------------------------
        -- Définir la période en fonction du type de règle
        --   daily   : le jour même (de 00:00 à 23:59)
        --   weekly  : du lundi au dimanche de la semaine
        --   monthly : du 1er au dernier jour du mois
        --   yearly  : du 1er janvier au 31 décembre
        -- ------------------------------------------------------
        CASE v_rule_period
            -- Période quotidienne : aujourd'hui seulement
            WHEN 'daily' THEN
                SET v_period_start = NEW.expense_date;
                SET v_period_end = NEW.expense_date;
            
            -- Période hebdomadaire : lundi à dimanche
            -- WEEKDAY() retourne 0 pour lundi, 1 pour mardi, etc.
            WHEN 'weekly' THEN
                SET v_period_start = DATE_SUB(NEW.expense_date, INTERVAL WEEKDAY(NEW.expense_date) DAY);
                SET v_period_end = DATE_ADD(v_period_start, INTERVAL 6 DAY);
            
            -- Période mensuelle : 1er au dernier jour du mois
            WHEN 'monthly' THEN
                SET v_period_start = DATE_FORMAT(NEW.expense_date, '%Y-%m-01');
                SET v_period_end = LAST_DAY(NEW.expense_date);
            
            -- Période annuelle : 1er janvier au 31 décembre
            WHEN 'yearly' THEN
                SET v_period_start = DATE_FORMAT(NEW.expense_date, '%Y-01-01');
                SET v_period_end = DATE_FORMAT(NEW.expense_date, '%Y-12-31');
        END CASE;
        
        -- ------------------------------------------------------
        -- Calculer le total déjà dépensé sur cette période
        --   COALESCE(SUM(...), 0) : retourne 0 si aucune dépense
        --   BETWEEN ... AND ... : filtre sur la période définie
        -- ------------------------------------------------------
        SELECT COALESCE(SUM(amount), 0)
        INTO v_already_spent
        FROM expenses
        WHERE user_id = NEW.user_id
          AND category_id = NEW.category_id
          AND expense_date BETWEEN v_period_start AND v_period_end;
        
        -- ------------------------------------------------------
        -- Vérifier si la nouvelle dépense dépasse la limite
        --   Si (déjà dépensé + nouvelle dépense) > max autorisé
        -- ------------------------------------------------------
        IF (v_already_spent + NEW.amount) > v_rule_max_amount THEN
            
            -- --------------------------------------------------
            -- Cas 1 : action = 'block' → bloquer l'insertion
            --   SIGNAL SQLSTATE '45000' : lève une erreur MySQL
            --   MESSAGE_TEXT : message neutre (sans devise)
            --   Le backend interceptera 'BUDGET_EXCEEDED_BLOCK'
            -- --------------------------------------------------
            IF v_rule_action = 'block' THEN
                SIGNAL SQLSTATE '45000' 
                SET MESSAGE_TEXT = 'BUDGET_EXCEEDED_BLOCK';
            
            -- --------------------------------------------------
            -- Cas 2 : action = 'warn' → créer une alerte
            --   INSERT INTO alerts : ajoute une notification
            --   Message structuré : 'BUDGET_WARNING:max:spent:amount'
            --   Le backend extraira les valeurs pour affichage
            -- --------------------------------------------------
            ELSEIF v_rule_action = 'warn' THEN
                INSERT INTO alerts (
                    user_id,
                    alert_type,
                    message,
                    is_read
                ) VALUES (
                    NEW.user_id,
                    'budget_warning',
                    CONCAT(
                        'BUDGET_WARNING:', v_rule_max_amount, ':',
                        v_already_spent, ':', NEW.amount
                    ),
                    FALSE
                );
            -- --------------------------------------------------
            -- Cas 3 : action = 'log' → rien à faire ici
            --   La dépense est autorisée sans alerte ni blocage
            -- --------------------------------------------------
            END IF;
        END IF;
    END IF;
    -- ----------------------------------------------------------
    -- Fin du trigger
    --   Si aucune règle trouvée (v_rule_max_amount IS NULL),
    --   on ne fait rien et la dépense est insérée normalement.
    -- ----------------------------------------------------------
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `after_insert_expenses_central` AFTER INSERT ON `expenses` FOR EACH ROW BEGIN
    INSERT INTO transactions_central (
        user_id,
        transaction_type,
        reference_id,
        amount,
        category_id,
        transaction_date,
        description,
        location,
        is_anomaly
    ) VALUES (
        NEW.user_id,
        'expense',
        NEW.expense_id,
        NEW.amount,
        NEW.category_id,
        NEW.expense_date,
        NEW.description,
        NEW.location,
        FALSE
    );
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `after_update_expenses_central` AFTER UPDATE ON `expenses` FOR EACH ROW BEGIN
    UPDATE transactions_central
    SET 
        amount = NEW.amount,
        category_id = NEW.category_id,
        transaction_date = NEW.expense_date,
        description = NEW.description,
        location = NEW.location
    WHERE transaction_type = 'expense'
      AND reference_id = NEW.expense_id
      AND user_id = NEW.user_id;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `after_delete_expenses_central` AFTER DELETE ON `expenses` FOR EACH ROW BEGIN
    DELETE FROM transactions_central
    WHERE transaction_type = 'expense'
      AND reference_id = OLD.expense_id
      AND user_id = OLD.user_id;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `export_logs`
--

DROP TABLE IF EXISTS `export_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `export_logs` (
  `export_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` enum('csv','pdf') COLLATE utf8mb4_unicode_ci NOT NULL,
  `file_path` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`export_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_created_at` (`created_at`),
  CONSTRAINT `export_logs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Historique des exports CSV/PDF effectués par les utilisateurs';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `income`
--

DROP TABLE IF EXISTS `income`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `income` (
  `income_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` int NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `source` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `income_date` date NOT NULL,
  `is_recurring` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`income_id`),
  KEY `idx_user_date` (`user_id`,`income_date`),
  KEY `idx_user_recurring` (`user_id`,`is_recurring`),
  KEY `idx_category` (`category_id`),
  CONSTRAINT `income_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `income_ibfk_2` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`) ON DELETE RESTRICT,
  CONSTRAINT `income_chk_1` CHECK ((`amount` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `after_insert_income_central` AFTER INSERT ON `income` FOR EACH ROW BEGIN
    INSERT INTO transactions_central (
        user_id,
        transaction_type,
        reference_id,
        amount,
        category_id,
        transaction_date,
        description,
        location,
        is_anomaly
    ) VALUES (
        NEW.user_id,
        'income',
        NEW.income_id,
        NEW.amount,
        NEW.category_id,
        NEW.income_date,
        NEW.description,
        NEW.source,
        FALSE
    );
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Temporary view structure for view `investment_diversification_view`
--

DROP TABLE IF EXISTS `investment_diversification_view`;
/*!50001 DROP VIEW IF EXISTS `investment_diversification_view`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `investment_diversification_view` AS SELECT 
 1 AS `user_id`,
 1 AS `investment_type`,
 1 AS `total_by_type`,
 1 AS `percent_by_type`,
 1 AS `risk_by_type`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `investment_future_value_view`
--

DROP TABLE IF EXISTS `investment_future_value_view`;
/*!50001 DROP VIEW IF EXISTS `investment_future_value_view`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `investment_future_value_view` AS SELECT 
 1 AS `investment_id`,
 1 AS `user_id`,
 1 AS `investment_type`,
 1 AS `amount_invested`,
 1 AS `current_value`,
 1 AS `estimated_return_rate`,
 1 AS `duration_months`,
 1 AS `start_date`,
 1 AS `maturity_date`,
 1 AS `future_value`,
 1 AS `estimated_gain`,
 1 AS `estimated_return_percent`,
 1 AS `risk_level`,
 1 AS `notes`,
 1 AS `maturity_status`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `investment_transactions`
--

DROP TABLE IF EXISTS `investment_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `investment_transactions` (
  `inv_trans_id` int NOT NULL AUTO_INCREMENT,
  `investment_id` int NOT NULL,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `transaction_type` enum('deposit','withdrawal','dividend') COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `transaction_date` date NOT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`inv_trans_id`),
  KEY `idx_investment_id` (`investment_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_transaction_date` (`transaction_date`),
  KEY `idx_type` (`transaction_type`),
  CONSTRAINT `investment_transactions_ibfk_1` FOREIGN KEY (`investment_id`) REFERENCES `investments` (`investment_id`) ON DELETE CASCADE,
  CONSTRAINT `investment_transactions_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `investment_transactions_chk_1` CHECK ((`amount` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=1731 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `after_insert_investment_central` AFTER INSERT ON `investment_transactions` FOR EACH ROW BEGIN
    INSERT INTO transactions_central (
        user_id,
        transaction_type,
        reference_id,
        amount,
        category_id,
        transaction_date,
        description,
        location,
        is_anomaly
    ) VALUES (
        NEW.user_id,
        'investment',
        NEW.inv_trans_id,
        NEW.amount,
        NULL,  -- L'investissement n'a pas de catégorie directe
        NEW.transaction_date,
        NEW.notes,
        NULL,
        FALSE
    );
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `investments`
--

DROP TABLE IF EXISTS `investments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `investments` (
  `investment_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `investment_type` enum('actions','obligations','fonds communs','immobilier','cryptomonnaies','etf','metaux_precieux','private_equity','crowdfunding','assurance_vie') COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount_invested` decimal(12,2) NOT NULL,
  `estimated_return_rate` decimal(5,2) NOT NULL,
  `start_date` date NOT NULL,
  `duration_months` int NOT NULL,
  `risk_level` enum('low','medium','high') COLLATE utf8mb4_unicode_ci DEFAULT 'medium',
  `current_value` decimal(12,2) DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `encrypt_notes` blob COMMENT 'Notes chiffrées (AES-256)',
  PRIMARY KEY (`investment_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_type` (`investment_type`),
  KEY `idx_risk` (`risk_level`),
  KEY `idx_user_type` (`user_id`,`investment_type`),
  CONSTRAINT `investments_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `investments_chk_1` CHECK ((`amount_invested` > 0)),
  CONSTRAINT `investments_chk_2` CHECK ((`duration_months` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=44 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Temporary view structure for view `monthly_expense_comparison`
--

DROP TABLE IF EXISTS `monthly_expense_comparison`;
/*!50001 DROP VIEW IF EXISTS `monthly_expense_comparison`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `monthly_expense_comparison` AS SELECT 
 1 AS `user_id`,
 1 AS `month`,
 1 AS `total_expenses`,
 1 AS `transaction_count`,
 1 AS `avg_expense`,
 1 AS `max_expense`,
 1 AS `min_expense`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `net_worth_view`
--

DROP TABLE IF EXISTS `net_worth_view`;
/*!50001 DROP VIEW IF EXISTS `net_worth_view`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `net_worth_view` AS SELECT 
 1 AS `user_id`,
 1 AS `pseudo`,
 1 AS `total_savings`,
 1 AS `total_investments`,
 1 AS `total_assets`,
 1 AS `total_liabilities`,
 1 AS `net_worth`,
 1 AS `calculation_date`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `recurring_expenses`
--

DROP TABLE IF EXISTS `recurring_expenses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `recurring_expenses` (
  `recurring_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category_id` int NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `location` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_method` enum('cash','card','transfer','other') COLLATE utf8mb4_unicode_ci DEFAULT 'card',
  `cycle` enum('daily','weekly','monthly','yearly') COLLATE utf8mb4_unicode_ci NOT NULL,
  `cycle_day` int DEFAULT NULL,
  `next_generation_date` date NOT NULL,
  `end_date` date DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`recurring_id`),
  KEY `category_id` (`category_id`),
  KEY `idx_user_active` (`user_id`,`is_active`),
  KEY `idx_next_generation` (`next_generation_date`),
  KEY `idx_user_category` (`user_id`,`category_id`),
  CONSTRAINT `recurring_expenses_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `recurring_expenses_ibfk_2` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`) ON DELETE RESTRICT,
  CONSTRAINT `recurring_expenses_chk_1` CHECK ((`amount` > 0)),
  CONSTRAINT `recurring_expenses_chk_2` CHECK ((`cycle_day` between 1 and 31))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `savings_goals`
--

DROP TABLE IF EXISTS `savings_goals`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `savings_goals` (
  `goal_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `goal_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `goal_type` enum('achat immobilier','retraite','voyage','précautions','projet','autre') COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_amount` decimal(12,2) NOT NULL,
  `current_amount` decimal(12,2) DEFAULT '0.00',
  `deadline` date NOT NULL,
  `monthly_recommended` decimal(12,2) DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `encrypt_notes` blob COMMENT 'Notes chiffrées (AES-256)',
  PRIMARY KEY (`goal_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_deadline` (`deadline`),
  KEY `idx_user_type` (`user_id`,`goal_type`),
  CONSTRAINT `savings_goals_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `savings_goals_chk_1` CHECK ((`target_amount` > 0)),
  CONSTRAINT `savings_goals_chk_2` CHECK ((`current_amount` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `before_insert_savings_goal` BEFORE INSERT ON `savings_goals` FOR EACH ROW BEGIN
    -- ----------------------------------------------------------
    -- Variable locale pour stocker le nombre de mois restants
    -- ----------------------------------------------------------
    DECLARE months_remaining INT;
    
    -- ----------------------------------------------------------
    -- VÉRIFICATION 1 : La date limite doit être dans le futur
    --   CURDATE() = date d'aujourd'hui
    --   Si deadline <= aujourd'hui → erreur
    -- ----------------------------------------------------------
    IF NEW.deadline <= CURDATE() THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'La date limite doit être dans le futur';
    END IF;
    
    -- ----------------------------------------------------------
    -- VÉRIFICATION 2 : Le montant cible doit être positif
    --   Déjà fait par CHECK, mais doublon de sécurité
    -- ----------------------------------------------------------
    IF NEW.target_amount <= 0 THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Le montant cible doit être supérieur à zéro';
    END IF;
    
    -- ----------------------------------------------------------
    -- CALCUL : Nombre de mois entre aujourd'hui et la deadline
    --   TIMESTAMPDIFF(MONTH, date1, date2) = différence en mois
    --   Exemple : entre 2026-05-09 et 2027-06-01 = 12 mois
    -- ----------------------------------------------------------
    SET months_remaining = TIMESTAMPDIFF(MONTH, CURDATE(), NEW.deadline);
    
    -- ----------------------------------------------------------
    -- SÉCURITÉ : Éviter la division par zéro
    --   Si mois_restants < 1, on force 1
    --   Évite une erreur SQL si deadline est demain
    -- ----------------------------------------------------------
    IF months_remaining < 1 THEN
        SET months_remaining = 1;
    END IF;
    
    -- ----------------------------------------------------------
    -- CALCUL : Épargne mensuelle recommandée
    --   Formule : (montant_cible - montant_actuel) / mois_restants
    --   Le résultat est stocké dans NEW.monthly_recommended
    -- ----------------------------------------------------------
    SET NEW.monthly_recommended = (NEW.target_amount - NEW.current_amount) / months_remaining;
    
-- --------------------------------------------------------------
-- FIN DU TRIGGER
-- --------------------------------------------------------------
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `before_insert_savings_goals_encrypt` BEFORE INSERT ON `savings_goals` FOR EACH ROW BEGIN
    -- Si une note claire est fournie, on la chiffre dans encrypt_notes
    IF NEW.notes IS NOT NULL AND NEW.encrypt_notes IS NULL THEN
        SET NEW.encrypt_notes = encrypt_data(NEW.notes);
        -- Optionnel : on peut garder ou supprimer la note claire
        -- SET NEW.notes = NULL; -- Désactiver pour garder la rétrocompatibilité
    END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `before_update_savings_goal` BEFORE UPDATE ON `savings_goals` FOR EACH ROW BEGIN
    -- ----------------------------------------------------------
    -- Variable locale pour les mois restants
    -- ----------------------------------------------------------
    DECLARE months_remaining INT;
    
    -- ----------------------------------------------------------
    -- VÉRIFICATION : La nouvelle date limite doit être dans le futur
    -- ----------------------------------------------------------
    IF NEW.deadline <= CURDATE() THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'La date limite doit être dans le futur';
    END IF;
    
    -- ----------------------------------------------------------
    -- CALCUL : Mois restants avec la nouvelle deadline
    -- ----------------------------------------------------------
    SET months_remaining = TIMESTAMPDIFF(MONTH, CURDATE(), NEW.deadline);
    
    -- ----------------------------------------------------------
    -- SÉCURITÉ : Éviter division par zéro
    -- ----------------------------------------------------------
    IF months_remaining < 1 THEN
        SET months_remaining = 1;
    END IF;
    
    -- ----------------------------------------------------------
    -- RECALCUL : monthly_recommended basé sur les nouvelles valeurs
    -- ----------------------------------------------------------
    SET NEW.monthly_recommended = (NEW.target_amount - NEW.current_amount) / months_remaining;
    
    -- ----------------------------------------------------------
    -- MISE À JOUR MANUELLE de updated_at
    --   Pour être sûr que updated_at reflète la modification
    --   Même si ON UPDATE CURRENT_TIMESTAMP est présent
    -- ----------------------------------------------------------
    SET NEW.updated_at = CURRENT_TIMESTAMP;
    
-- --------------------------------------------------------------
-- FIN DU TRIGGER
-- --------------------------------------------------------------
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `after_update_goal_achieved_alert` AFTER UPDATE ON `savings_goals` FOR EACH ROW BEGIN
    -- ==============================================================
    -- 4.1 DÉCLARATION DES VARIABLES
    -- ==============================================================
    DECLARE v_message TEXT;
    
    -- ==============================================================
    -- 4.2 VÉRIFICATION : objectif DEVENU atteint ?
    -- ==============================================================
    -- Condition 1 : avant la mise à jour, objectif PAS atteint
    --               (OLD.current_amount < OLD.target_amount)
    -- Condition 2 : après la mise à jour, objectif ATTEINT
    --               (NEW.current_amount >= NEW.target_amount)
    -- ==============================================================
    IF OLD.current_amount < OLD.target_amount 
       AND NEW.current_amount >= NEW.target_amount THEN
        
        -- ----------------------------------------------------------
        -- Construction du message de félicitations
        -- Message structuré : 'GOAL_ACHIEVED:goal_id:goal_name'
        -- Le backend pourra parser et afficher avec emojis
        -- ----------------------------------------------------------
        SET v_message = CONCAT(
            'GOAL_ACHIEVED:', 
            NEW.goal_id, ':', 
            NEW.goal_name
        );
        
        -- ----------------------------------------------------------
        -- Insertion de l'alerte dans la table alerts
        -- ----------------------------------------------------------
        INSERT INTO alerts (
            user_id,
            alert_type,
            message,
            is_read
        ) VALUES (
            NEW.user_id,
            'goal_achieved',    -- Type spécifique pour objectif atteint
            v_message,
            FALSE               -- Non lue (nouvelle alerte)
        );
        
    END IF;
    
    -- ==============================================================
    -- 4.3 Si l'objectif n'est pas devenu atteint, rien ne se passe
    -- ==============================================================
    
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Temporary view structure for view `savings_progress_view`
--

DROP TABLE IF EXISTS `savings_progress_view`;
/*!50001 DROP VIEW IF EXISTS `savings_progress_view`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `savings_progress_view` AS SELECT 
 1 AS `user_id`,
 1 AS `goal_id`,
 1 AS `goal_name`,
 1 AS `goal_type`,
 1 AS `target_amount`,
 1 AS `current_amount`,
 1 AS `progress_percent`,
 1 AS `remaining_amount`,
 1 AS `days_remaining`,
 1 AS `months_remaining`,
 1 AS `monthly_recommended`,
 1 AS `status`,
 1 AS `deadline`,
 1 AS `notes`,
 1 AS `created_at`,
 1 AS `updated_at`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `savings_projection_view`
--

DROP TABLE IF EXISTS `savings_projection_view`;
/*!50001 DROP VIEW IF EXISTS `savings_projection_view`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `savings_projection_view` AS SELECT 
 1 AS `goal_id`,
 1 AS `user_id`,
 1 AS `goal_name`,
 1 AS `goal_type`,
 1 AS `target_amount`,
 1 AS `current_amount`,
 1 AS `remaining_amount`,
 1 AS `monthly_recommended`,
 1 AS `monthly_optimistic`,
 1 AS `months_needed_optimistic`,
 1 AS `projected_date_optimistic`,
 1 AS `monthly_realistic`,
 1 AS `months_needed_realistic`,
 1 AS `projected_date_realistic`,
 1 AS `monthly_pessimistic`,
 1 AS `months_needed_pessimistic`,
 1 AS `projected_date_pessimistic`,
 1 AS `original_deadline`,
 1 AS `feasibility_status`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `savings_transactions`
--

DROP TABLE IF EXISTS `savings_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `savings_transactions` (
  `saving_id` int NOT NULL AUTO_INCREMENT,
  `goal_id` int NOT NULL,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `transaction_date` date NOT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`saving_id`),
  KEY `idx_goal_id` (`goal_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_transaction_date` (`transaction_date`),
  CONSTRAINT `savings_transactions_ibfk_1` FOREIGN KEY (`goal_id`) REFERENCES `savings_goals` (`goal_id`) ON DELETE CASCADE,
  CONSTRAINT `savings_transactions_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `savings_transactions_chk_1` CHECK ((`amount` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `after_insert_savings_transaction` AFTER INSERT ON `savings_transactions` FOR EACH ROW BEGIN
    -- ----------------------------------------------------------
    -- Mise à jour du montant actuel dans savings_goals
    --   NEW.goal_id : l'objectif concerné par le versement
    --   NEW.amount : le montant versé
    --   On ajoute ce montant à current_amount
    -- ----------------------------------------------------------
    UPDATE savings_goals
    SET current_amount = current_amount + NEW.amount,
        updated_at = CURRENT_TIMESTAMP
    WHERE goal_id = NEW.goal_id;
    
-- --------------------------------------------------------------
-- FIN DU TRIGGER
-- --------------------------------------------------------------
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `after_insert_savings_central` AFTER INSERT ON `savings_transactions` FOR EACH ROW BEGIN
    INSERT INTO transactions_central (
        user_id,
        transaction_type,
        reference_id,
        amount,
        category_id,
        transaction_date,
        description,
        location,
        is_anomaly
    ) VALUES (
        NEW.user_id,
        'saving',
        NEW.saving_id,
        NEW.amount,
        NULL,  -- L'épargne n'a pas de catégorie directe
        NEW.transaction_date,
        NEW.notes,
        NULL,
        FALSE
    );
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `after_delete_savings_transaction` AFTER DELETE ON `savings_transactions` FOR EACH ROW BEGIN
    -- ----------------------------------------------------------
    -- Soustraction du montant supprimé
    --   OLD.goal_id : l'objectif concerné
    --   OLD.amount : le montant qui a été supprimé
    --   On soustrait ce montant de current_amount
    --   MAX(0, ...) : empêche current_amount de devenir négatif
    -- ----------------------------------------------------------
    UPDATE savings_goals
    SET current_amount = GREATEST(0, current_amount - OLD.amount),
        updated_at = CURRENT_TIMESTAMP
    WHERE goal_id = OLD.goal_id;
    
-- --------------------------------------------------------------
-- FIN DU TRIGGER
-- --------------------------------------------------------------
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `transactions_central`
--

DROP TABLE IF EXISTS `transactions_central`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `transactions_central` (
  `trans_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `transaction_type` enum('expense','saving','investment','income') COLLATE utf8mb4_unicode_ci NOT NULL,
  `reference_id` int NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `category_id` int DEFAULT NULL,
  `transaction_date` date NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `location` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_anomaly` tinyint(1) DEFAULT '0',
  `anomaly_reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`trans_id`,`transaction_date`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_category_id` (`category_id`),
  KEY `idx_user_date` (`user_id`,`transaction_date`),
  KEY `idx_user_type` (`user_id`,`transaction_type`),
  KEY `idx_anomaly` (`user_id`,`is_anomaly`),
  KEY `idx_reference` (`transaction_type`,`reference_id`),
  CONSTRAINT `transactions_central_chk_1` CHECK ((`amount` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=1828 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
/*!50100 PARTITION BY RANGE (((year(`transaction_date`) * 100) + month(`transaction_date`)))
(PARTITION p_archive VALUES LESS THAN (202605) ENGINE = InnoDB,
 PARTITION p_202605 VALUES LESS THAN (202606) ENGINE = InnoDB,
 PARTITION p_202606 VALUES LESS THAN (202607) ENGINE = InnoDB,
 PARTITION p_202607 VALUES LESS THAN (202608) ENGINE = InnoDB,
 PARTITION p_202608 VALUES LESS THAN (202609) ENGINE = InnoDB,
 PARTITION p_202609 VALUES LESS THAN (202610) ENGINE = InnoDB,
 PARTITION p_202610 VALUES LESS THAN (202611) ENGINE = InnoDB,
 PARTITION p_202611 VALUES LESS THAN (202612) ENGINE = InnoDB,
 PARTITION p_202612 VALUES LESS THAN (202701) ENGINE = InnoDB,
 PARTITION p_202701 VALUES LESS THAN (202702) ENGINE = InnoDB,
 PARTITION p_202702 VALUES LESS THAN (202703) ENGINE = InnoDB,
 PARTITION p_202703 VALUES LESS THAN (202704) ENGINE = InnoDB,
 PARTITION p_202704 VALUES LESS THAN (202705) ENGINE = InnoDB,
 PARTITION p_202705 VALUES LESS THAN (202706) ENGINE = InnoDB,
 PARTITION p_202706 VALUES LESS THAN (202707) ENGINE = InnoDB,
 PARTITION p_202707 VALUES LESS THAN (202708) ENGINE = InnoDB,
 PARTITION p_202708 VALUES LESS THAN (202709) ENGINE = InnoDB,
 PARTITION p_202709 VALUES LESS THAN (202710) ENGINE = InnoDB,
 PARTITION p_202710 VALUES LESS THAN (202711) ENGINE = InnoDB,
 PARTITION p_202711 VALUES LESS THAN (202712) ENGINE = InnoDB,
 PARTITION p_202712 VALUES LESS THAN (202801) ENGINE = InnoDB,
 PARTITION p_202801 VALUES LESS THAN (202802) ENGINE = InnoDB,
 PARTITION p_202802 VALUES LESS THAN (202803) ENGINE = InnoDB,
 PARTITION p_202803 VALUES LESS THAN (202804) ENGINE = InnoDB,
 PARTITION p_202804 VALUES LESS THAN (202805) ENGINE = InnoDB,
 PARTITION p_202805 VALUES LESS THAN (202806) ENGINE = InnoDB,
 PARTITION p_202806 VALUES LESS THAN (202807) ENGINE = InnoDB,
 PARTITION p_202807 VALUES LESS THAN (202808) ENGINE = InnoDB,
 PARTITION p_202808 VALUES LESS THAN (202809) ENGINE = InnoDB,
 PARTITION p_202809 VALUES LESS THAN (202810) ENGINE = InnoDB,
 PARTITION p_202810 VALUES LESS THAN (202811) ENGINE = InnoDB,
 PARTITION p_202811 VALUES LESS THAN (202812) ENGINE = InnoDB,
 PARTITION p_202812 VALUES LESS THAN (202901) ENGINE = InnoDB,
 PARTITION p_future VALUES LESS THAN MAXVALUE ENGINE = InnoDB) */;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `before_insert_transactions_check_user` BEFORE INSERT ON `transactions_central` FOR EACH ROW BEGIN
    DECLARE v_user_exists INT;
    DECLARE v_error_msg VARCHAR(500);
    
    SELECT COUNT(*) INTO v_user_exists
    FROM users
    WHERE user_id = NEW.user_id AND is_active = TRUE;
    
    IF v_user_exists = 0 THEN
        SET v_error_msg = CONCAT('Utilisateur "', NEW.user_id, '" inexistant ou inactif');
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;
    END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `before_insert_transactions_check_category` BEFORE INSERT ON `transactions_central` FOR EACH ROW BEGIN
    DECLARE v_category_exists INT;
    DECLARE v_error_msg VARCHAR(500);
    
    IF NEW.category_id IS NOT NULL THEN
        SELECT COUNT(*) INTO v_category_exists
        FROM categories
        WHERE category_id = NEW.category_id;
        
        IF v_category_exists = 0 THEN
            SET v_error_msg = CONCAT('Categorie "', NEW.category_id, '" inexistante');
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;
        END IF;
    END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Temporary view structure for view `user_dashboard_view`
--

DROP TABLE IF EXISTS `user_dashboard_view`;
/*!50001 DROP VIEW IF EXISTS `user_dashboard_view`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `user_dashboard_view` AS SELECT 
 1 AS `user_id`,
 1 AS `pseudo`,
 1 AS `current_month_expenses`,
 1 AS `total_savings`,
 1 AS `total_invested`,
 1 AS `avg_goal_progress_percent`,
 1 AS `goals_achieved`,
 1 AS `last_login`,
 1 AS `account_created_at`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `user_preferences`
--

DROP TABLE IF EXISTS `user_preferences`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_preferences` (
  `pref_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `currency` varchar(3) COLLATE utf8mb4_unicode_ci DEFAULT 'EUR',
  `theme` enum('light','dark','system') COLLATE utf8mb4_unicode_ci DEFAULT 'system',
  `notifications` json DEFAULT NULL,
  `alert_threshold` decimal(12,2) DEFAULT '100.00',
  `monthly_budget_alert` tinyint(1) DEFAULT '1',
  `savings_reminder` tinyint(1) DEFAULT '1',
  `investment_risk_tolerance` enum('low','medium','high') COLLATE utf8mb4_unicode_ci DEFAULT 'medium',
  `language` varchar(5) COLLATE utf8mb4_unicode_ci DEFAULT 'fr',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`pref_id`),
  UNIQUE KEY `user_id` (`user_id`),
  CONSTRAINT `user_preferences_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `user_sessions`
--

DROP TABLE IF EXISTS `user_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_sessions` (
  `session_id` int NOT NULL AUTO_INCREMENT,
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expires_at` timestamp NOT NULL,
  `ip_address` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `last_activity` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`session_id`),
  UNIQUE KEY `token` (`token`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_expires_at` (`expires_at`),
  KEY `idx_last_activity` (`last_activity`),
  CONSTRAINT `user_sessions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=172 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `user_id` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `last_name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `first_name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pseudo` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `google_id` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `last_login` timestamp NULL DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `pseudo` (`pseudo`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `google_id` (`google_id`),
  KEY `idx_email` (`email`),
  KEY `idx_pseudo` (`pseudo`),
  KEY `idx_google_id` (`google_id`),
  KEY `idx_is_active` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `audit_users_insert` AFTER INSERT ON `users` FOR EACH ROW BEGIN
    INSERT INTO audit_log (
        user_id, user_ip, user_agent, table_name, record_id, action, new_value
    ) VALUES (
        -- Qui a fait l'action ? (NULL = système ou l'utilisateur lui-même s'il s'inscrit)
        NULL,
        get_current_user_ip(),
        get_current_user_agent(),
        'users',
        NEW.user_id,
        'INSERT',
        JSON_OBJECT(
            'user_id', NEW.user_id,
            'pseudo', NEW.pseudo,
            'email', NEW.email,
            'is_active', NEW.is_active
        )
    );
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `before_update_user_id` BEFORE UPDATE ON `users` FOR EACH ROW BEGIN
    -- ==============================================================
    -- 4.1 DÉCLARATION DES VARIABLES
    -- ==============================================================
    DECLARE v_error_msg VARCHAR(500);
    
    -- ==============================================================
    -- 4.2 VÉRIFICATION : user_id n'a PAS changé ?
    -- ==============================================================
    -- OLD.user_id : valeur AVANT la mise à jour
    -- NEW.user_id : valeur APRÈS la mise à jour
    -- Si elles sont différentes, l'utilisateur essaie de modifier son ID
    -- ==============================================================
    IF OLD.user_id != NEW.user_id THEN
        
        -- ----------------------------------------------------------
        -- Construction du message d'erreur
        -- ----------------------------------------------------------
        SET v_error_msg = CONCAT(
            'Modification de user_id interdite. ',
            'Ancienne valeur : "', OLD.user_id, '", ',
            'Nouvelle valeur : "', NEW.user_id, '".'
        );
        
        -- ----------------------------------------------------------
        -- Blocage de l'opération avec SIGNAL
        -- SQLSTATE '45000' = erreur utilisateur personnalisée
        -- ----------------------------------------------------------
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;
        
    END IF;
    
    -- ==============================================================
    -- 4.3 Si user_id n'a pas changé
    -- ==============================================================
    -- Le trigger se termine normalement et la mise à jour est autorisée
    -- pour les autres colonnes (email, password_hash, is_active, etc.)
    -- ==============================================================
    
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `audit_users_update` AFTER UPDATE ON `users` FOR EACH ROW BEGIN
    DECLARE v_changed_columns JSON;
    
    -- Construire la liste des colonnes qui ont changé
    SET v_changed_columns = JSON_ARRAY();
    
    IF OLD.pseudo != NEW.pseudo THEN
        SET v_changed_columns = JSON_ARRAY_APPEND(v_changed_columns, '$', 'pseudo');
    END IF;
    
    IF OLD.email != NEW.email THEN
        SET v_changed_columns = JSON_ARRAY_APPEND(v_changed_columns, '$', 'email');
    END IF;
    
    IF OLD.password_hash != NEW.password_hash THEN
        SET v_changed_columns = JSON_ARRAY_APPEND(v_changed_columns, '$', 'password_hash');
    END IF;
    
    IF OLD.is_active != NEW.is_active THEN
        SET v_changed_columns = JSON_ARRAY_APPEND(v_changed_columns, '$', 'is_active');
    END IF;
    
    -- Si des colonnes ont changé, on enregistre l'audit
    IF JSON_LENGTH(v_changed_columns) > 0 THEN
        INSERT INTO audit_log (
            user_id, user_ip, user_agent, table_name, record_id, action,
            old_value, new_value, changed_columns
        ) VALUES (
            NULL,
            get_current_user_ip(),
            get_current_user_agent(),
            'users',
            NEW.user_id,
            'UPDATE',
            JSON_OBJECT('pseudo', OLD.pseudo, 'email', OLD.email, 'is_active', OLD.is_active),
            JSON_OBJECT('pseudo', NEW.pseudo, 'email', NEW.email, 'is_active', NEW.is_active),
            v_changed_columns
        );
    END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `before_delete_user_prevent_if_active` BEFORE DELETE ON `users` FOR EACH ROW BEGIN
    -- ==============================================================
    -- 4.1 DÉCLARATION DES VARIABLES
    -- ==============================================================
    DECLARE v_active_goals_count INT;
    DECLARE v_investments_count INT;
    DECLARE v_error_msg VARCHAR(500);
    
    -- ==============================================================
    -- 4.2 COMPTER LES OBJECTIFS D'ÉPARGNE NON ATTEINTS
    -- ==============================================================
    -- On compte les objectifs où current_amount < target_amount
    -- (objectifs pas encore atteints)
    -- ==============================================================
    SELECT COUNT(*) INTO v_active_goals_count
    FROM savings_goals
    WHERE user_id = OLD.user_id
      AND current_amount < target_amount;
    
    -- ==============================================================
    -- 4.3 COMPTER LES INVESTISSEMENTS
    -- ==============================================================
    SELECT COUNT(*) INTO v_investments_count
    FROM investments
    WHERE user_id = OLD.user_id;
    
    -- ==============================================================
    -- 4.4 VÉRIFICATION : empêcher suppression SI données existent
    -- ==============================================================
    IF v_active_goals_count > 0 OR v_investments_count > 0 THEN
        
        -- ----------------------------------------------------------
        -- Construction du message d'erreur personnalisé
        -- ----------------------------------------------------------
        SET v_error_msg = CONCAT(
            'Suppression physique impossible. ',
            'L\'utilisateur "', OLD.user_id, '" a encore ',
            v_active_goals_count, ' objectif(s) non atteint(s) et ',
            v_investments_count, ' investissement(s). ',
            'Utilisez is_active = FALSE pour désactiver le compte.'
        );
        
        -- ----------------------------------------------------------
        -- Blocage de la suppression
        -- ----------------------------------------------------------
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;
        
    END IF;
    
    -- ==============================================================
    -- 4.5 Si aucune donnée active, la suppression est autorisée
    -- ==============================================================
    
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `audit_users_delete` AFTER DELETE ON `users` FOR EACH ROW BEGIN
    INSERT INTO audit_log (
        user_id, user_ip, user_agent, table_name, record_id, action, old_value
    ) VALUES (
        NULL,
        get_current_user_ip(),
        get_current_user_agent(),
        'users',
        OLD.user_id,
        'DELETE',
        JSON_OBJECT(
            'user_id', OLD.user_id,
            'pseudo', OLD.pseudo,
            'email', OLD.email,
            'is_active', OLD.is_active
        )
    );
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Dumping events for database 'app_finance_db'
--
/*!50106 SET @save_time_zone= @@TIME_ZONE */ ;
/*!50106 DROP EVENT IF EXISTS `daily_check_investment_maturity` */;
DELIMITER ;;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;;
/*!50003 SET character_set_client  = utf8mb4 */ ;;
/*!50003 SET character_set_results = utf8mb4 */ ;;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;;
/*!50003 SET sql_mode              = '' */ ;;
/*!50003 SET @saved_time_zone      = @@time_zone */ ;;
/*!50003 SET time_zone             = 'SYSTEM' */ ;;
/*!50106 CREATE*/ /*!50117 DEFINER=`root`@`localhost`*/ /*!50106 EVENT `daily_check_investment_maturity` ON SCHEDULE EVERY 1 DAY STARTS '2026-05-29 01:00:00' ON COMPLETION NOT PRESERVE ENABLE COMMENT 'Vérifie les investissements proches de l échéance et crée des alertes' DO BEGIN
    DECLARE v_investment_id INT;
    DECLARE v_user_id VARCHAR(7);
    DECLARE v_investment_type VARCHAR(50);
    DECLARE v_maturity_date DATE;
    DECLARE v_days_left INT;
    DECLARE v_done BOOLEAN DEFAULT FALSE;
    
    DECLARE inv_cursor CURSOR FOR
        SELECT 
            investment_id,
            user_id,
            investment_type,
            DATE_ADD(start_date, INTERVAL duration_months MONTH) AS maturity_date
        FROM investments
        WHERE duration_months > 0;
    
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;
    
    OPEN inv_cursor;
    
    read_loop: LOOP
        FETCH inv_cursor INTO v_investment_id, v_user_id, v_investment_type, v_maturity_date;
        
        IF v_done THEN
            LEAVE read_loop;
        END IF;
        
        SET v_days_left = DATEDIFF(v_maturity_date, CURDATE());
        
        -- Alerte si échéance dans 30, 7, 3, 2, 1 jours ou aujourd'hui
        IF v_days_left IN (30, 7, 3, 2, 1, 0) AND v_days_left >= 0 THEN
            -- Vérifier si une alerte existe déjà pour cet investissement à cette date
            SET @alert_exists = 0;
            
            SELECT COUNT(*) INTO @alert_exists
            FROM alerts
            WHERE user_id = v_user_id
            AND alert_type = 'investment_maturity'
            AND reference_id = v_investment_id
            AND DATE(created_at) = CURDATE();
            
            IF @alert_exists = 0 THEN
                INSERT INTO alerts (user_id, alert_type, message, reference_id, is_read)
                VALUES (
                    v_user_id,
                    'investment_maturity',
                    CONCAT('📈 Votre investissement ', v_investment_type, ' arrive à échéance dans ', v_days_left, IF(v_days_left <= 1, ' jour', ' jours')),
                    v_investment_id,
                    FALSE
                );
            END IF;
        END IF;
    END LOOP;
    
    CLOSE inv_cursor;
END */ ;;
/*!50003 SET time_zone             = @saved_time_zone */ ;;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;;
/*!50003 SET character_set_client  = @saved_cs_client */ ;;
/*!50003 SET character_set_results = @saved_cs_results */ ;;
/*!50003 SET collation_connection  = @saved_col_connection */ ;;
/*!50106 DROP EVENT IF EXISTS `daily_detect_anomalies` */;;
DELIMITER ;;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;;
/*!50003 SET character_set_client  = utf8mb4 */ ;;
/*!50003 SET character_set_results = utf8mb4 */ ;;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;;
/*!50003 SET sql_mode              = '' */ ;;
/*!50003 SET @saved_time_zone      = @@time_zone */ ;;
/*!50003 SET time_zone             = 'SYSTEM' */ ;;
/*!50106 CREATE*/ /*!50117 DEFINER=`root`@`localhost`*/ /*!50106 EVENT `daily_detect_anomalies` ON SCHEDULE EVERY 1 DAY STARTS '2026-05-10 01:00:00' ON COMPLETION NOT PRESERVE ENABLE COMMENT 'Détecte les transactions anormales quotidiennement à 01h00' DO BEGIN
    -- ==============================================================
    -- 6.1 RÈGLE N°1 : TRANSACTIONS > 1000€
    -- ==============================================================
    -- On marque comme anomalies toutes les transactions des 7 derniers jours
    -- dont le montant dépasse 1000€ et qui ne sont pas déjà marquées.
    -- 
    -- Pourquoi 7 jours ?
    --   - Évite de remarquer d'anciennes transactions déjà traitées
    --   - Se concentre sur les transactions récentes
    -- ==============================================================
    UPDATE transactions_central
    SET 
        is_anomaly = TRUE,
        anomaly_reason = 'Montant supérieur à 1000'  -- Raison explicite
    WHERE 
        amount > 1000                                    -- Seuil de détection
        AND is_anomaly = FALSE                           -- Pas déjà marquée
        AND transaction_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY);  -- 7 derniers jours
    
    -- ==============================================================
    -- 6.2 RÈGLE N°2 : TRANSACTIONS > 2 × MOYENNE DE L'UTILISATEUR
    -- ==============================================================
    -- Cette règle est plus sophistiquée :
    --   1. On calcule d'abord la moyenne des transactions des 30 derniers jours
    --      pour chaque utilisateur (sous-requête stats)
    --   2. On joint cette moyenne à la table transactions_central
    --   3. On marque les transactions où montant > 2 × moyenne
    -- ==============================================================
    UPDATE transactions_central tc
    JOIN (
        -- ------------------------------------------------------
        -- SOUS-REQUÊTE : Calcul de la moyenne par utilisateur
        -- ------------------------------------------------------
        SELECT 
            user_id,
            AVG(amount) AS avg_amount   -- Moyenne des montants
        FROM transactions_central
        WHERE 
            transaction_type IN ('expense', 'income')   -- On ignore épargne/investissements
            AND transaction_date > DATE_SUB(CURDATE(), INTERVAL 30 DAY)  -- 30 derniers jours
            AND is_anomaly = FALSE                      -- Évite les anomalies déjà marquées
        GROUP BY user_id                                -- Une ligne par utilisateur
    ) stats ON tc.user_id = stats.user_id               -- Jointure sur user_id
    SET 
        tc.is_anomaly = TRUE,
        tc.anomaly_reason = CONCAT(
            'Montant supérieur à 2x la moyenne (',
            ROUND(stats.avg_amount, 2),
            ')'
        )
    WHERE 
        tc.amount > 2 * stats.avg_amount                -- Condition de dépassement
        AND tc.is_anomaly = FALSE                       -- Pas déjà marquée
        AND tc.transaction_type IN ('expense', 'income') -- Mêmes types que la moyenne
        AND tc.transaction_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY);  -- 7 derniers jours
    
    -- ==============================================================
    -- NOTE IMPORTANTE SUR LES SEUILS
    -- ==============================================================
    -- Le facteur 2 (2 × moyenne) peut être ajusté selon les besoins :
    --   - 1.5 : plus sensible (détecte plus d'anomalies)
    --   - 2.0 : équilibré (recommandé pour MVP)
    --   - 3.0 : moins sensible (seulement les très grosses anomalies)
    -- 
    -- Pour modifier ce seuil, changer la condition :
    --   tc.amount > 2 * stats.avg_amount
    -- ==============================================================
    
END */ ;;
/*!50003 SET time_zone             = @saved_time_zone */ ;;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;;
/*!50003 SET character_set_client  = @saved_cs_client */ ;;
/*!50003 SET character_set_results = @saved_cs_results */ ;;
/*!50003 SET collation_connection  = @saved_col_connection */ ;;
/*!50106 DROP EVENT IF EXISTS `daily_generate_recurring_expenses` */;;
DELIMITER ;;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;;
/*!50003 SET character_set_client  = utf8mb4 */ ;;
/*!50003 SET character_set_results = utf8mb4 */ ;;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;;
/*!50003 SET sql_mode              = '' */ ;;
/*!50003 SET @saved_time_zone      = @@time_zone */ ;;
/*!50003 SET time_zone             = 'SYSTEM' */ ;;
/*!50106 CREATE*/ /*!50117 DEFINER=`root`@`localhost`*/ /*!50106 EVENT `daily_generate_recurring_expenses` ON SCHEDULE EVERY 1 DAY STARTS '2026-05-10 02:00:00' ON COMPLETION NOT PRESERVE ENABLE COMMENT 'Génère les dépenses récurrentes quotidiennement' DO BEGIN
    -- ==============================================================
    -- 8.1 DÉCLARATION DES VARIABLES
    -- ==============================================================
    -- Chaque variable stocke une valeur lue depuis recurring_expenses
    -- ==============================================================
    
    -- Identifiant unique de la règle récurrente
    DECLARE v_recur_id INT;
    
    -- Identifiant de l'utilisateur (ex: '123ABCD')
    DECLARE v_user_id VARCHAR(7);
    
    -- Identifiant de la catégorie (ex: Loisirs = 5)
    DECLARE v_category_id INT;
    
    -- Montant de la dépense récurrente (ex: 12.99 pour Netflix)
    DECLARE v_amount DECIMAL(12,2);
    
    -- Description (ex: 'Abonnement Netflix')
    DECLARE v_description TEXT;
    
    -- Lieu (ex: 'Netflix', 'EDF', 'Mairie Paris')
    DECLARE v_location VARCHAR(255);
    
    -- Moyen de paiement (cash, card, transfer, other)
    DECLARE v_payment_method ENUM('cash', 'card', 'transfer', 'other');
    
    -- Cycle : daily, weekly, monthly, yearly
    DECLARE v_cycle ENUM('daily', 'weekly', 'monthly', 'yearly');
    
    -- Jour du mois pour les cycles mensuels (ex: 15 pour le 15 du mois)
    -- NULL signifie "dernier jour du mois"
    DECLARE v_cycle_day INT;
    
    -- Prochaine date à laquelle cette dépense doit être générée
    DECLARE v_next_generation DATE;
    
    -- Date de fin de la récurrence (NULL = sans fin)
    DECLARE v_end_date DATE;
    
    -- Nouvelle date de génération calculée pour la prochaine fois
    DECLARE v_new_next_date DATE;
    
    -- Flag de fin de curseur (TRUE quand on a parcouru toutes les lignes)
    DECLARE v_done BOOLEAN DEFAULT FALSE;
    
    -- ==============================================================
    -- 8.2 DÉCLARATION DU CURSEUR
    -- ==============================================================
    -- Un curseur permet de parcourir ligne par ligne les résultats d'une requête
    -- C'est comme une boucle 'for each' en SQL
    -- ==============================================================
    DECLARE recur_cursor CURSOR FOR
        SELECT 
            recurring_id,
            user_id,
            category_id,
            amount,
            description,
            location,
            payment_method,
            cycle,
            cycle_day,
            next_generation_date,
            end_date
        FROM recurring_expenses
        WHERE is_active = TRUE                           -- Règle active uniquement
          AND next_generation_date <= CURDATE()           -- Date de génération atteinte
          AND (end_date IS NULL OR end_date > CURDATE()); -- Pas de date de fin ou date non dépassée
    
    -- ==============================================================
    -- 8.3 GESTIONNAIRE DE FIN DE CURSEUR
    -- ==============================================================
    -- Quand le curseur n'a plus de ligne à lire, MySQL lève une exception 'NOT FOUND'
    -- Ce gestionnaire attrape cette exception et met v_done à TRUE
    -- ==============================================================
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;
    
    -- ==============================================================
    -- 8.4 OUVERTURE DU CURSEUR
    -- ==============================================================
    OPEN recur_cursor;
    
    -- ==============================================================
    -- 8.5 BOUCLE DE LECTURE
    -- ==============================================================
    read_loop: LOOP
        
        -- ----------------------------------------------------------
        -- Lire la ligne suivante du curseur et stocker dans les variables
        -- ----------------------------------------------------------
        FETCH recur_cursor INTO 
            v_recur_id, v_user_id, v_category_id, v_amount, v_description,
            v_location, v_payment_method, v_cycle, v_cycle_day, 
            v_next_generation, v_end_date;
        
        -- ----------------------------------------------------------
        -- Si plus de ligne à lire, sortir de la boucle
        -- ----------------------------------------------------------
        IF v_done THEN
            LEAVE read_loop;
        END IF;
        
        -- ==========================================================
        -- 8.5.1 INSÉRER LA DÉPENSE DANS LA TABLE EXPENSES
        -- ==========================================================
        -- La dépense est créée avec la date next_generation comme date réelle
        -- C'est la date à laquelle l'abonnement a été prélevé
        -- ----------------------------------------------------------
        INSERT INTO expenses (
            user_id,
            category_id,
            amount,
            description,
            expense_date,        -- Date réelle de la dépense
            location,
            payment_method,
            is_recurring         -- TRUE car issue d'une règle récurrente
        ) VALUES (
            v_user_id,
            v_category_id,
            v_amount,
            v_description,
            v_next_generation,   -- La date de génération devient la date de dépense
            v_location,
            v_payment_method,
            TRUE                 -- Marquer comme récurrente
        );
        
        -- ==========================================================
        -- 8.5.2 CALCULER LA PROCHAINE DATE DE GÉNÉRATION
        -- ==========================================================
        -- En fonction du cycle, on ajoute la durée appropriée
        -- ==========================================================
        CASE v_cycle
            
            -- ------------------------------------------------------
            -- CAS CYCLE QUOTIDIEN
            -- On ajoute 1 jour à la date actuelle
            -- ------------------------------------------------------
            WHEN 'daily' THEN
                SET v_new_next_date = DATE_ADD(v_next_generation, INTERVAL 1 DAY);
            
            -- ------------------------------------------------------
            -- CAS CYCLE HEBDOMADAIRE
            -- On ajoute 7 jours à la date actuelle
            -- ------------------------------------------------------
            WHEN 'weekly' THEN
                SET v_new_next_date = DATE_ADD(v_next_generation, INTERVAL 7 DAY);
            
            -- ------------------------------------------------------
            -- CAS CYCLE MENSUEL (le plus complexe)
            -- ------------------------------------------------------
            WHEN 'monthly' THEN
                -- Sous-cas : un jour spécifique est défini (ex: 15)
                IF v_cycle_day IS NOT NULL THEN
                    -- Ajouter 1 mois à la date actuelle
                    SET v_new_next_date = DATE_ADD(v_next_generation, INTERVAL 1 MONTH);
                    
                    -- Problème : certains mois n'ont pas 31 jours
                    -- Exemple : 31 janvier + 1 mois = 31 février (n'existe pas)
                    -- MySQL ajuste automatiquement au dernier jour du mois
                    -- On vérifie donc si le jour a changé
                    IF DAY(v_new_next_date) != v_cycle_day THEN
                        -- Si le jour a changé, on prend le dernier jour du mois
                        SET v_new_next_date = LAST_DAY(v_new_next_date);
                    END IF;
                ELSE
                    -- Sous-cas : NULL = dernier jour du mois
                    -- Exemple : si auj = 31 janvier, prochain = 28/29 février
                    SET v_new_next_date = LAST_DAY(DATE_ADD(v_next_generation, INTERVAL 1 MONTH));
                END IF;
            
            -- ------------------------------------------------------
            -- CAS CYCLE ANNUEL
            -- On ajoute 1 an à la date actuelle
            -- ------------------------------------------------------
            WHEN 'yearly' THEN
                SET v_new_next_date = DATE_ADD(v_next_generation, INTERVAL 1 YEAR);
                
        END CASE;
        
        -- ==========================================================
        -- 8.5.3 VÉRIFIER SI LA NOUVELLE DATE DÉPASSE end_date
        -- ==========================================================
        -- Si une date de fin est définie ET que la nouvelle date est après,
        -- on désactive la règle (elle ne sera plus jamais générée)
        -- Sinon, on met simplement à jour next_generation_date
        -- ==========================================================
        IF v_end_date IS NOT NULL AND v_new_next_date > v_end_date THEN
            
            -- ------------------------------------------------------
            -- Désactiver la règle (is_active = FALSE)
            -- Mettre à jour updated_at pour tracer la désactivation
            -- ------------------------------------------------------
            UPDATE recurring_expenses
            SET is_active = FALSE,
                updated_at = CURRENT_TIMESTAMP
            WHERE recurring_id = v_recur_id;
            
        ELSE
            
            -- ------------------------------------------------------
            -- Mettre à jour la prochaine date de génération
            -- ------------------------------------------------------
            UPDATE recurring_expenses
            SET next_generation_date = v_new_next_date,
                updated_at = CURRENT_TIMESTAMP
            WHERE recurring_id = v_recur_id;
            
        END IF;
        
    END LOOP;
    
    -- ==============================================================
    -- 8.6 FERMETURE DU CURSEUR
    -- ==============================================================
    -- Toujours fermer le curseur pour libérer les ressources
    -- ==============================================================
    CLOSE recur_cursor;
    
END */ ;;
/*!50003 SET time_zone             = @saved_time_zone */ ;;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;;
/*!50003 SET character_set_client  = @saved_cs_client */ ;;
/*!50003 SET character_set_results = @saved_cs_results */ ;;
/*!50003 SET collation_connection  = @saved_col_connection */ ;;
/*!50106 DROP EVENT IF EXISTS `hourly_cleanup_expired_sessions` */;;
DELIMITER ;;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;;
/*!50003 SET character_set_client  = utf8mb4 */ ;;
/*!50003 SET character_set_results = utf8mb4 */ ;;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;;
/*!50003 SET sql_mode              = '' */ ;;
/*!50003 SET @saved_time_zone      = @@time_zone */ ;;
/*!50003 SET time_zone             = 'SYSTEM' */ ;;
/*!50106 CREATE*/ /*!50117 DEFINER=`root`@`localhost`*/ /*!50106 EVENT `hourly_cleanup_expired_sessions` ON SCHEDULE EVERY 1 HOUR STARTS '2026-05-10 17:26:38' ON COMPLETION NOT PRESERVE ENABLE COMMENT 'Nettoie les sessions expirées toutes les heures' DO BEGIN
    -- ==============================================================
    -- SUPPRESSION DES SESSIONS EXPIRÉES
    -- ==============================================================
    -- La condition expires_at < NOW() sélectionne toutes les sessions
    -- dont la date d'expiration est antérieure à la date/heure actuelle.
    -- 
    -- Exemple concret :
    --   - NOW() = 2026-05-10 14:30:00
    --   - expires_at = 2026-05-10 14:00:00 → SUPPRIMÉE (expirée)
    --   - expires_at = 2026-05-10 15:00:00 → GARDÉE (encore valide)
    -- ==============================================================
    DELETE FROM user_sessions
    WHERE expires_at < NOW();
    
    -- ==============================================================
    -- NOTE SUR LE NETTOYAGE PHYSIQUE
    -- ==============================================================
    -- Cette suppression est DÉFINITIVE.
    -- On ne garde pas d'historique des sessions pour des raisons :
    --   - Sécurité (un token ne doit pas pouvoir être réutilisé)
    --   - Performance (pas de soft delete inutile)
    --   - Confidentialité (on ne conserve pas les IPs inutilement)
    -- ==============================================================
    
END */ ;;
/*!50003 SET time_zone             = @saved_time_zone */ ;;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;;
/*!50003 SET character_set_client  = @saved_cs_client */ ;;
/*!50003 SET character_set_results = @saved_cs_results */ ;;
/*!50003 SET collation_connection  = @saved_col_connection */ ;;
/*!50106 DROP EVENT IF EXISTS `monthly_add_partition` */;;
DELIMITER ;;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;;
/*!50003 SET character_set_client  = utf8mb4 */ ;;
/*!50003 SET character_set_results = utf8mb4 */ ;;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;;
/*!50003 SET sql_mode              = '' */ ;;
/*!50003 SET @saved_time_zone      = @@time_zone */ ;;
/*!50003 SET time_zone             = 'SYSTEM' */ ;;
/*!50106 CREATE*/ /*!50117 DEFINER=`root`@`localhost`*/ /*!50106 EVENT `monthly_add_partition` ON SCHEDULE EVERY 1 MONTH STARTS '2026-06-01 02:00:00' ON COMPLETION NOT PRESERVE ENABLE COMMENT 'Ajoute automatiquement une partition pour le mois suivant' DO CALL AddNextMonthPartition() */ ;;
/*!50003 SET time_zone             = @saved_time_zone */ ;;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;;
/*!50003 SET character_set_client  = @saved_cs_client */ ;;
/*!50003 SET character_set_results = @saved_cs_results */ ;;
/*!50003 SET collation_connection  = @saved_col_connection */ ;;
/*!50106 DROP EVENT IF EXISTS `monthly_goal_review` */;;
DELIMITER ;;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;;
/*!50003 SET character_set_client  = utf8mb4 */ ;;
/*!50003 SET character_set_results = utf8mb4 */ ;;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;;
/*!50003 SET sql_mode              = '' */ ;;
/*!50003 SET @saved_time_zone      = @@time_zone */ ;;
/*!50003 SET time_zone             = 'SYSTEM' */ ;;
/*!50106 CREATE*/ /*!50117 DEFINER=`root`@`localhost`*/ /*!50106 EVENT `monthly_goal_review` ON SCHEDULE EVERY 1 MONTH STARTS '2026-06-01 08:00:00' ON COMPLETION NOT PRESERVE ENABLE COMMENT 'Vérifie les objectifs d épargne chaque premier jour du mois' DO BEGIN
    -- ==============================================================
    -- 6.1 DÉCLARATION DES VARIABLES
    -- ==============================================================
    
    -- Identifiant unique de l'objectif d'épargne
    DECLARE v_goal_id INT;
    
    -- Identifiant de l'utilisateur (ex: '123ABCD')
    DECLARE v_user_id VARCHAR(7);
    
    -- Nom de l'objectif (ex: 'Voyage au Japon')
    DECLARE v_goal_name VARCHAR(100);
    
    -- Montant cible à atteindre (ex: 3000€)
    DECLARE v_target_amount DECIMAL(12,2);
    
    -- Montant déjà épargné (ex: 500€)
    DECLARE v_current_amount DECIMAL(12,2);
    
    -- Date limite pour atteindre l'objectif (ex: 2027-06-01)
    DECLARE v_deadline DATE;
    
    -- Montant recommandé à épargner chaque mois (calculé par trigger)
    DECLARE v_monthly_recommended DECIMAL(12,2);
    
    -- Date de création de l'objectif (pour compter les mois écoulés)
    DECLARE v_created_at TIMESTAMP;
    
    -- Nombre de mois écoulés depuis la création
    DECLARE v_months_passed INT;
    
    -- Montant théorique attendu si épargne recommandée respectée
    -- Formule : v_months_passed × v_monthly_recommended
    DECLARE v_expected_amount DECIMAL(12,2);
    
    -- Flag de fin de curseur (TRUE quand plus de lignes à lire)
    DECLARE v_done BOOLEAN DEFAULT FALSE;
    
    -- ==============================================================
    -- 6.2 CURSEUR : OBJECTIFS NON ATTEINTS ET NON EXPIRÉS
    -- ==============================================================
    -- On exclut :
    --   - Les objectifs déjà atteints (current_amount >= target_amount)
    --   - Les objectifs expirés (deadline <= CURDATE())
    -- ==============================================================
    DECLARE goal_cursor CURSOR FOR
        SELECT 
            sg.goal_id,
            sg.user_id,
            sg.goal_name,
            sg.target_amount,
            sg.current_amount,
            sg.deadline,
            sg.monthly_recommended,
            sg.created_at
        FROM savings_goals sg
        WHERE sg.current_amount < sg.target_amount   -- Non atteint
          AND sg.deadline > CURDATE();                -- Non expiré
    
    -- ==============================================================
    -- 6.3 GESTIONNAIRE DE FIN DE CURSEUR
    -- ==============================================================
    -- Quand le curseur n'a plus de ligne, MySQL lève l'exception 'NOT FOUND'
    -- Ce gestionnaire attrape cette exception et met v_done à TRUE
    -- ==============================================================
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;
    
    -- ==============================================================
    -- 6.4 OUVERTURE DU CURSEUR
    -- ==============================================================
    OPEN goal_cursor;
    
    -- ==============================================================
    -- 6.5 BOUCLE DE LECTURE
    -- ==============================================================
    read_loop: LOOP
        
        -- ----------------------------------------------------------
        -- Lire la ligne suivante du curseur
        -- ----------------------------------------------------------
        FETCH goal_cursor INTO 
            v_goal_id, v_user_id, v_goal_name, v_target_amount,
            v_current_amount, v_deadline, v_monthly_recommended, v_created_at;
        
        -- ----------------------------------------------------------
        -- Si plus de ligne, sortir de la boucle
        -- ----------------------------------------------------------
        IF v_done THEN
            LEAVE read_loop;
        END IF;
        
        -- ==========================================================
        -- 6.5.1 CALCUL DU NOMBRE DE MOIS ÉCOULÉS
        -- ==========================================================
        -- TIMESTAMPDIFF(MONTH, date1, date2) retourne la différence en mois
        -- Exemple : entre 2026-01-15 et 2026-05-10 = 4 mois (arrondi à l'inférieur)
        -- ==========================================================
        SET v_months_passed = TIMESTAMPDIFF(MONTH, v_created_at, CURDATE());
        
        -- ----------------------------------------------------------
        -- Éviter division par zéro dans le calcul du pourcentage
        -- Si aucun mois n'est passé (objectif créé aujourd'hui), on sort
        -- ----------------------------------------------------------
        IF v_months_passed = 0 THEN
            -- Objectif créé aujourd'hui, pas de vérification nécessaire
            -- On passe à l'objectif suivant
            ITERATE read_loop;
        END IF;
        
        -- ==========================================================
        -- 6.5.2 CALCUL DU MONTANT ATTENDU
        -- ==========================================================
        -- Principe : si l'utilisateur avait épargné exactement la somme
        -- recommandée chaque mois, il aurait actuellement :
        --   mois_écoulés × recommandation_mensuelle
        -- ==========================================================
        SET v_expected_amount = v_months_passed * v_monthly_recommended;
        
        -- ==========================================================
        -- 6.5.3 DÉTECTION DU RETARD (SEUIL À 80%)
        -- ==========================================================
        -- Condition : épargne réelle < 80% de l'épargne attendue
        -- 
        -- Pourquoi 80% et pas 100% ?
        --   - Les utilisateurs peuvent avoir des mois difficiles
        --   - Les arrondis peuvent créer de petits écarts
        --   - Un retard de 20% est significatif et mérite une alerte
        --   - En dessous de 80% = risque de ne pas atteindre l'objectif
        -- ==========================================================
        IF v_current_amount < v_expected_amount * 0.8 THEN
            
            -- ------------------------------------------------------
            -- CRÉATION D'UNE ALERTE DANS LA TABLE alerts
            -- ------------------------------------------------------
            -- Format du message : 'RETARD_OBJECTIF:goal_id:goal_name:retard_montant'
            -- Structure structurée pour que le backend puisse parser facilement
            -- 
            -- Exemple : 'RETARD_OBJECTIF:5:Voyage au Japon:250.00'
            --   → 250.00€ de retard par rapport à l'objectif
            -- ======================================================
            INSERT INTO alerts (
                user_id,           -- À qui est destinée l'alerte
                alert_type,        -- 'goal_reminder' (type spécifique)
                message,           -- Message structuré (sans devise codée)
                is_read            -- FALSE = non lue (nouvelle alerte)
            ) VALUES (
                v_user_id,
                'goal_reminder',
                CONCAT(
                    'RETARD_OBJECTIF:',           -- Code d'identification
                    v_goal_id, ':',               -- ID de l'objectif
                    v_goal_name, ':',             -- Nom de l'objectif
                    ROUND(v_expected_amount - v_current_amount, 2)  -- Montant du retard
                ),
                FALSE
            );
            
        END IF;
        
    END LOOP;
    
    -- ==============================================================
    -- 6.6 FERMETURE DU CURSEUR
    -- ==============================================================
    -- Toujours fermer le curseur pour libérer les ressources mémoire
    -- ==============================================================
    CLOSE goal_cursor;
    
END */ ;;
/*!50003 SET time_zone             = @saved_time_zone */ ;;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;;
/*!50003 SET character_set_client  = @saved_cs_client */ ;;
/*!50003 SET character_set_results = @saved_cs_results */ ;;
/*!50003 SET collation_connection  = @saved_col_connection */ ;;
/*!50106 DROP EVENT IF EXISTS `weekly_cleanup_alerts` */;;
DELIMITER ;;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;;
/*!50003 SET character_set_client  = utf8mb4 */ ;;
/*!50003 SET character_set_results = utf8mb4 */ ;;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;;
/*!50003 SET sql_mode              = '' */ ;;
/*!50003 SET @saved_time_zone      = @@time_zone */ ;;
/*!50003 SET time_zone             = 'SYSTEM' */ ;;
/*!50106 CREATE*/ /*!50117 DEFINER=`root`@`localhost`*/ /*!50106 EVENT `weekly_cleanup_alerts` ON SCHEDULE EVERY 1 WEEK STARTS '2026-05-10 20:28:21' ON COMPLETION NOT PRESERVE ENABLE COMMENT 'Nettoie les vieilles alertes chaque dimanche à 04h00' DO BEGIN
    -- ==============================================================
    -- 6.1 PHASE 1 : SOFT DELETE DES ALERTES LUES ET ANCIENNES
    -- ==============================================================
    -- Conditions :
    --   1. is_read = TRUE : l'utilisateur a déjà vu cette alerte
    --   2. created_at < (NOW() - 365 jours) : alerte de plus d'un an
    --   3. is_deleted = FALSE : pas déjà supprimée
    --
    -- Pourquoi 365 jours ?
    --   - Garder un historique d'un an minimum (conformité)
    --   - L'utilisateur peut consulter ses alertes sur 12 mois
    --   - Au-delà, on les cache (soft delete)
    -- ==============================================================
    UPDATE alerts
    SET is_deleted = TRUE
    WHERE is_read = TRUE                              -- Lue par l'utilisateur
      AND created_at < DATE_SUB(NOW(), INTERVAL 365 DAY)  -- Plus d'un an
      AND is_deleted = FALSE;                         -- Pas déjà supprimée
    
    -- ==============================================================
    -- 6.2 PHASE 2 : PURGE DÉFINITIVE DES ALERTES SOFT DELETE ANCIENNES
    -- ==============================================================
    -- Conditions :
    --   1. is_deleted = TRUE : déjà marquée supprimée
    --   2. created_at < (NOW() - 90 jours) : supprimée depuis plus de 90 jours
    --
    -- Pourquoi 90 jours ?
    --   - Délai de rétention raisonnable après suppression
    --   - Permet une éventuelle restauration si erreur
    --   - Au-delà, l'espace est libéré définitivement
    -- ==============================================================
    DELETE FROM alerts
    WHERE is_deleted = TRUE                           -- Déjà soft delete
      AND created_at < DATE_SUB(NOW(), INTERVAL 90 DAY);  -- Supprimée depuis +90 jours
    
    -- ==============================================================
    -- NOTE SUR LES DURÉES
    -- ==============================================================
    -- Ces durées (365 jours, 90 jours) peuvent être ajustées :
    --   - Pour plus d'historique : augmenter à 730 jours (2 ans)
    --   - Pour économiser l'espace : réduire à 180 jours / 30 jours
    --   - Selon les exigences légales de votre pays
    -- ==============================================================
    
END */ ;;
/*!50003 SET time_zone             = @saved_time_zone */ ;;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;;
/*!50003 SET character_set_client  = @saved_cs_client */ ;;
/*!50003 SET character_set_results = @saved_cs_results */ ;;
/*!50003 SET collation_connection  = @saved_col_connection */ ;;
/*!50106 DROP EVENT IF EXISTS `weekly_investment_update` */;;
DELIMITER ;;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;;
/*!50003 SET character_set_client  = utf8mb4 */ ;;
/*!50003 SET character_set_results = utf8mb4 */ ;;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;;
/*!50003 SET sql_mode              = '' */ ;;
/*!50003 SET @saved_time_zone      = @@time_zone */ ;;
/*!50003 SET time_zone             = 'SYSTEM' */ ;;
/*!50106 CREATE*/ /*!50117 DEFINER=`root`@`localhost`*/ /*!50106 EVENT `weekly_investment_update` ON SCHEDULE EVERY 1 WEEK STARTS '2026-05-10 19:22:48' ON COMPLETION NOT PRESERVE ENABLE COMMENT 'Met à jour la valeur des investissements chaque dimanche à 03h00' DO BEGIN
    -- ==============================================================
    -- 5.1 DÉCLARATION DES VARIABLES
    -- ==============================================================
    
    -- Identifiant de l'investissement
    DECLARE v_investment_id INT;
    
    -- Montant initial investi (ex: 10000€)
    DECLARE v_amount_invested DECIMAL(12,2);
    
    -- Taux de rendement annuel estimé (ex: 7.50 pour 7.5%)
    DECLARE v_return_rate DECIMAL(5,2);
    
    -- Date de début de l'investissement
    DECLARE v_start_date DATE;
    
    -- Durée totale en mois (ex: 60 pour 5 ans)
    DECLARE v_duration_months INT;
    
    -- Nombre de mois écoulés depuis le début
    DECLARE v_months_elapsed INT;
    
    -- Nouvelle valeur calculée (initial + intérêts)
    DECLARE v_new_value DECIMAL(15,2);
    
    -- Flag de fin de curseur
    DECLARE v_done BOOLEAN DEFAULT FALSE;
    
    -- ==============================================================
    -- 5.2 CURSEUR : tous les investissements avec date de début valide
    -- ==============================================================
    DECLARE inv_cursor CURSOR FOR
        SELECT 
            investment_id,
            amount_invested,
            estimated_return_rate,
            start_date,
            duration_months
        FROM investments
        WHERE start_date <= CURDATE()      -- Investissement déjà commencé
          AND duration_months > 0;         -- Durée positive (évite division par zéro)
    
    -- Gestionnaire de fin de curseur
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;
    
    -- ==============================================================
    -- 5.3 OUVERTURE DU CURSEUR
    -- ==============================================================
    OPEN inv_cursor;
    
    -- ==============================================================
    -- 5.4 BOUCLE DE LECTURE
    -- ==============================================================
    read_loop: LOOP
        
        FETCH inv_cursor INTO 
            v_investment_id, v_amount_invested, v_return_rate,
            v_start_date, v_duration_months;
        
        IF v_done THEN
            LEAVE read_loop;
        END IF;
        
        -- ----------------------------------------------------------
        -- Calculer le nombre de mois écoulés depuis le début
        -- TIMESTAMPDIFF(MONTH, date1, date2) = différence en mois
        -- Exemple : entre 2026-01-01 et 2026-05-10 = 4 mois
        -- ----------------------------------------------------------
        SET v_months_elapsed = TIMESTAMPDIFF(MONTH, v_start_date, CURDATE());
        
        -- ----------------------------------------------------------
        -- Empêcher de dépasser la durée totale de l'investissement
        -- Si l'investissement a duré plus que prévu, on bloque à duration_months
        -- ----------------------------------------------------------
        IF v_months_elapsed > v_duration_months THEN
            SET v_months_elapsed = v_duration_months;
        END IF;
        
        -- ----------------------------------------------------------
        -- Calculer la nouvelle valeur avec la fonction calculate_future_value
        -- Cette fonction applique la formule des intérêts composés :
        --   VF = Principal × (1 + taux_mensuel)^nb_mois
        -- ----------------------------------------------------------
        SET v_new_value = calculate_future_value(
            v_amount_invested,   -- Montant initial
            v_return_rate,       -- Taux annuel (%)
            v_months_elapsed     -- Mois écoulés
        );
        
        -- ----------------------------------------------------------
        -- Mettre à jour la valeur actuelle dans la table
        -- updated_at est automatiquement mis à jour
        -- ----------------------------------------------------------
        UPDATE investments
        SET current_value = v_new_value,
            updated_at = CURRENT_TIMESTAMP
        WHERE investment_id = v_investment_id;
        
    END LOOP;
    
    -- ==============================================================
    -- 5.5 FERMETURE DU CURSEUR
    -- ==============================================================
    CLOSE inv_cursor;
    
END */ ;;
/*!50003 SET time_zone             = @saved_time_zone */ ;;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;;
/*!50003 SET character_set_client  = @saved_cs_client */ ;;
/*!50003 SET character_set_results = @saved_cs_results */ ;;
/*!50003 SET collation_connection  = @saved_col_connection */ ;;
DELIMITER ;
/*!50106 SET TIME_ZONE= @save_time_zone */ ;

--
-- Dumping routines for database 'app_finance_db'
--
/*!50003 DROP FUNCTION IF EXISTS `calculate_future_value` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` FUNCTION `calculate_future_value`(
    p_principal DECIMAL(12,2),   -- Montant initial investi
    p_annual_rate DECIMAL(5,2),  -- Taux annuel en pourcentage (ex: 7.50)
    p_months INT                  -- Nombre de mois écoulés
) RETURNS decimal(15,2)
    READS SQL DATA
    DETERMINISTIC
    COMMENT 'Calcule valeur future avec intérêts composés'
BEGIN
    DECLARE v_future_value DECIMAL(15,2);
    DECLARE v_monthly_rate DECIMAL(10,8);
    DECLARE v_months INT;
    
    -- ----------------------------------------------------------
    -- Gestion des paramètres invalides
    -- ----------------------------------------------------------
    IF p_principal <= 0 OR p_months <= 0 THEN
        RETURN p_principal;
    END IF;
    
    -- ----------------------------------------------------------
    -- Conversion du taux annuel en taux mensuel
    --   Exemple : 7.5% annuel = 0.625% mensuel
    -- ----------------------------------------------------------
    SET v_monthly_rate = p_annual_rate / 100 / 12;
    
    -- ----------------------------------------------------------
    -- Nombre de mois à considérer
    -- ----------------------------------------------------------
    SET v_months = p_months;
    
    -- ----------------------------------------------------------
    -- Calcul : Principal × (1 + taux mensuel)^nombre de mois
    --   POW(X, Y) = X à la puissance Y
    -- ----------------------------------------------------------
    SET v_future_value = p_principal * POW(1 + v_monthly_rate, v_months);
    
    -- ----------------------------------------------------------
    -- Arrondi à 2 décimales
    -- ----------------------------------------------------------
    RETURN ROUND(v_future_value, 2);
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP FUNCTION IF EXISTS `decrypt_data` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` FUNCTION `decrypt_data`(p_encrypted BLOB) RETURNS text CHARSET utf8mb4 COLLATE utf8mb4_unicode_ci
    DETERMINISTIC
    COMMENT 'Déchiffre les données avec AES-256'
BEGIN
    IF p_encrypted IS NULL THEN
        RETURN NULL;
    END IF;
    RETURN AES_DECRYPT(p_encrypted, @encryption_key);
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP FUNCTION IF EXISTS `encrypt_data` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` FUNCTION `encrypt_data`(p_data TEXT) RETURNS blob
    DETERMINISTIC
    COMMENT 'Chiffre les données avec AES-256'
BEGIN
    IF p_data IS NULL THEN
        RETURN NULL;
    END IF;
    RETURN AES_ENCRYPT(p_data, @encryption_key);
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP FUNCTION IF EXISTS `get_current_user_agent` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` FUNCTION `get_current_user_agent`() RETURNS varchar(255) CHARSET utf8mb4 COLLATE utf8mb4_unicode_ci
    READS SQL DATA
    DETERMINISTIC
    COMMENT 'Retourne le user-agent (variable de session)'
BEGIN
    RETURN @current_user_agent;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP FUNCTION IF EXISTS `get_current_user_ip` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` FUNCTION `get_current_user_ip`() RETURNS varchar(45) CHARSET utf8mb4 COLLATE utf8mb4_unicode_ci
    READS SQL DATA
    DETERMINISTIC
    COMMENT 'Retourne l IP de l utilisateur courant (variable de session)'
BEGIN
    RETURN @current_user_ip;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `AddExpenseWithTransaction` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `AddExpenseWithTransaction`(
    -- ==========================================================
    -- PARAMÈTRES D'ENTRÉE (INPUT)
    -- ==========================================================
    IN p_user_id VARCHAR(7),              -- Identifiant utilisateur (ex: '123ABCD')
    IN p_category_name VARCHAR(50),       -- Nom de la catégorie (ex: 'Alimentation')
    IN p_amount DECIMAL(12,2),            -- Montant de la dépense (ex: 45.90)
    IN p_description TEXT,                -- Description libre (ex: 'Courses Carrefour')
    IN p_expense_date DATE,               -- Date réelle de la dépense (ex: '2026-05-10')
    IN p_location VARCHAR(255),           -- Lieu (ex: 'Carrefour Bercy')
    IN p_payment_method ENUM('cash', 'card', 'transfer', 'other'),  -- Moyen de paiement
    
    -- ==========================================================
    -- PARAMÈTRES DE SORTIE (OUTPUT)
    -- ==========================================================
    OUT p_expense_id INT,                 -- ID de la dépense créée
    OUT p_status VARCHAR(20),             -- 'SUCCESS' ou 'ERROR'
    OUT p_message VARCHAR(500)            -- Message d'information ou d'erreur
)
BEGIN
    -- ==============================================================
    -- 4.1 DÉCLARATION DES VARIABLES LOCALES
    -- ==============================================================
    
    -- Stocke l'ID de la catégorie récupéré depuis la table categories
    DECLARE v_category_id INT;
    
    -- Stocke le dernier ID inséré dans expenses (pour le retour)
    DECLARE v_new_expense_id INT;
    
    -- Variable pour stocker les messages d'erreur avant SIGNAL
    DECLARE v_error_msg VARCHAR(500);
    
    -- ==============================================================
    -- 4.2 GESTIONNAIRE D'ERREUR SQL
    -- ==============================================================
    -- Si une erreur SQL survient (ex: clé étrangère, contrainte CHECK),
    -- ce gestionnaire capture l'erreur, annule la transaction et
    -- renvoie un message d'erreur personnalisé.
    -- ==============================================================
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        -- ----------------------------------------------------------
        -- Annuler toutes les modifications en cours
        -- ----------------------------------------------------------
        ROLLBACK;
        
        -- ----------------------------------------------------------
        -- Remplir les paramètres de sortie avec l'erreur
        -- ----------------------------------------------------------
        SET p_status = 'ERROR';
        SET p_message = 'Erreur lors de l\'ajout de la dépense. Vérifiez les données.';
        
        -- ----------------------------------------------------------
        -- Propager l'erreur pour que le backend puisse la traiter
        -- ----------------------------------------------------------
        RESIGNAL;
    END;
    
    -- ==============================================================
    -- 4.3 VALIDATION DES PARAMÈTRES
    -- ==============================================================
    
    -- --------------------------------------------------------------
    -- Vérifier que le montant est strictement positif
    -- --------------------------------------------------------------
    IF p_amount <= 0 THEN
        SET v_error_msg = 'Le montant doit être supérieur à zéro';
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;
    END IF;
    
    -- --------------------------------------------------------------
    -- Vérifier que la date n'est pas dans le futur
    -- --------------------------------------------------------------
    IF p_expense_date > CURDATE() THEN
        SET v_error_msg = 'La date de dépense ne peut pas être dans le futur';
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;
    END IF;
    
    -- --------------------------------------------------------------
    -- Vérifier que l'utilisateur existe (optionnel mais recommandé)
    -- --------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM users WHERE user_id = p_user_id AND is_active = TRUE) THEN
        SET v_error_msg = CONCAT('Utilisateur "', p_user_id, '" non trouvé ou inactif');
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;
    END IF;
    
    -- ==============================================================
    -- 4.4 RÉCUPÉRATION DE L'ID DE CATÉGORIE
    -- ==============================================================
    -- On cherche l'ID correspondant au nom et au type 'expense'
    -- Si la catégorie n'existe pas, v_category_id reste NULL
    -- ==============================================================
    SELECT category_id INTO v_category_id
    FROM categories
    WHERE category_name = p_category_name 
      AND category_type = 'expense';
    
    -- --------------------------------------------------------------
    -- Vérifier que la catégorie existe
    -- --------------------------------------------------------------
    IF v_category_id IS NULL THEN
        SET v_error_msg = CONCAT('Catégorie "', p_category_name, '" non trouvée pour les dépenses');
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_error_msg;
    END IF;
    
    -- ==============================================================
    -- 4.5 DÉMARRER UNE TRANSACTION EXPLICITE
    -- ==============================================================
    -- START TRANSACTION : à partir d'ici, toutes les modifications
    -- sont temporaires jusqu'à COMMIT ou ROLLBACK
    -- Cela garantit l'ATOMICITÉ : soit tout réussit, soit tout est annulé
    -- ==============================================================
    START TRANSACTION;
    
    -- ==============================================================
    -- 4.6 INSERTION DANS LA TABLE expenses
    -- ==============================================================
    INSERT INTO expenses (
        user_id,
        category_id,
        amount,
        description,
        expense_date,
        location,
        payment_method
    ) VALUES (
        p_user_id,
        v_category_id,
        p_amount,
        p_description,
        p_expense_date,
        p_location,
        p_payment_method
    );
    
    -- ==============================================================
    -- 4.7 RÉCUPÉRATION DE L'ID GÉNÉRÉ AUTOMATIQUEMENT
    -- ==============================================================
    -- LAST_INSERT_ID() retourne le dernier ID AUTO_INCREMENT généré
    -- par la connexion MySQL en cours (pas influencé par d'autres utilisateurs)
    -- C'est fiable même en environnement multi-utilisateurs
    -- ==============================================================
    SET v_new_expense_id = LAST_INSERT_ID();
    SET p_expense_id = v_new_expense_id;
    
    -- ==============================================================
    -- 4.8 INSERTION DANS transactions_central
    -- ==============================================================
    -- Normalement, un trigger AFTER INSERT sur expenses fait ce travail.
    -- Mais on le fait ici explicitement pour être absolument sûrs
    -- que la transaction centrale est créée dans la même transaction.
    -- ==============================================================
    INSERT INTO transactions_central (
        user_id,
        transaction_type,
        reference_id,
        amount,
        category_id,
        transaction_date,
        description,
        location,
        is_anomaly
    ) VALUES (
        p_user_id,
        'expense',
        v_new_expense_id,
        p_amount,
        v_category_id,
        p_expense_date,
        p_description,
        p_location,
        FALSE
    );
    
    -- ==============================================================
    -- 4.9 VALIDATION DE LA TRANSACTION
    -- ==============================================================
    -- COMMIT : toutes les modifications deviennent permanentes
    -- Si on arrive ici, c'est que toutes les insertions ont réussi
    -- ==============================================================
    COMMIT;
    
    -- ==============================================================
    -- 4.10 RENSEIGNER LES PARAMÈTRES DE SORTIE (SUCCÈS)
    -- ==============================================================
    SET p_status = 'SUCCESS';
    SET p_message = CONCAT('Dépense ajoutée avec succès. ID: ', v_new_expense_id);
    
-- ==============================================================
-- 4.11 FIN DE LA PROCÉDURE
-- ==============================================================
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `AddNextMonthPartition` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `AddNextMonthPartition`()
BEGIN
    DECLARE v_next_month INT;
    DECLARE v_partition_name VARCHAR(20);
    DECLARE v_max_partition INT;
    
    SET v_next_month = YEAR(DATE_ADD(CURDATE(), INTERVAL 1 MONTH)) * 100 
                       + MONTH(DATE_ADD(CURDATE(), INTERVAL 1 MONTH));
    
    SELECT MAX(CAST(SUBSTRING(PARTITION_NAME, 3) AS UNSIGNED)) INTO v_max_partition
    FROM INFORMATION_SCHEMA.PARTITIONS
    WHERE TABLE_NAME = 'transactions_central'
      AND PARTITION_NAME REGEXP '^p_[0-9]{6}$';
    
    IF v_next_month > v_max_partition THEN
        SET v_partition_name = CONCAT('p_', v_next_month);
        
        SET @sql = CONCAT(
            'ALTER TABLE transactions_central ',
            'REORGANIZE PARTITION p_future INTO (',
            'PARTITION ', v_partition_name, ' VALUES LESS THAN (', v_next_month + 1, '),',
            'PARTITION p_future VALUES LESS THAN MAXVALUE)'
        );
        
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `CheckBudgetBeforeExpense` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `CheckBudgetBeforeExpense`(
    IN p_user_id VARCHAR(7),
    IN p_category_id INT,
    IN p_amount DECIMAL(12,2),
    IN p_expense_date DATE,
    OUT p_is_allowed BOOLEAN,
    OUT p_max_amount DECIMAL(12,2),
    OUT p_already_spent DECIMAL(12,2),
    OUT p_requested_amount DECIMAL(12,2)
)
BEGIN
    -- ----------------------------------------------------------
    -- Déclaration des variables locales
    -- ----------------------------------------------------------
    DECLARE v_rule_max_amount DECIMAL(12,2);
    DECLARE v_rule_action ENUM('warn', 'block', 'log');
    DECLARE v_already_spent DECIMAL(12,2);
    DECLARE v_period_start DATE;
    DECLARE v_period_end DATE;
    DECLARE v_rule_period ENUM('daily', 'weekly', 'monthly', 'yearly');
    
    -- ----------------------------------------------------------
    -- Initialisation des paramètres de sortie (valeurs par défaut)
    --   p_is_allowed = TRUE : par défaut, autorisé
    --   p_max_amount = 0    : pas de limite par défaut
    --   p_already_spent = 0 : rien dépensé par défaut
    --   p_requested_amount = p_amount : copie du montant demandé
    -- ----------------------------------------------------------
    SET p_is_allowed = TRUE;
    SET p_max_amount = 0;
    SET p_already_spent = 0;
    SET p_requested_amount = p_amount;
    
    -- ----------------------------------------------------------
    -- Récupérer la règle active pour cette catégorie et utilisateur
    -- ----------------------------------------------------------
    SELECT max_amount, action_on_exceed, period
    INTO v_rule_max_amount, v_rule_action, v_rule_period
    FROM budget_rules
    WHERE user_id = p_user_id
      AND category_id = p_category_id
      AND is_active = TRUE;
    
    -- ----------------------------------------------------------
    -- Si une règle existe (v_rule_max_amount n'est PAS NULL)
    -- ----------------------------------------------------------
    IF v_rule_max_amount IS NOT NULL THEN
        
        -- ------------------------------------------------------
        -- Stocker le montant maximum pour le retour
        -- ------------------------------------------------------
        SET p_max_amount = v_rule_max_amount;
        
        -- ------------------------------------------------------
        -- Définir la période selon le type de règle
        -- ------------------------------------------------------
        CASE v_rule_period
            WHEN 'daily' THEN
                SET v_period_start = p_expense_date;
                SET v_period_end = p_expense_date;
            WHEN 'weekly' THEN
                SET v_period_start = DATE_SUB(p_expense_date, INTERVAL WEEKDAY(p_expense_date) DAY);
                SET v_period_end = DATE_ADD(v_period_start, INTERVAL 6 DAY);
            WHEN 'monthly' THEN
                SET v_period_start = DATE_FORMAT(p_expense_date, '%Y-%m-01');
                SET v_period_end = LAST_DAY(p_expense_date);
            WHEN 'yearly' THEN
                SET v_period_start = DATE_FORMAT(p_expense_date, '%Y-01-01');
                SET v_period_end = DATE_FORMAT(p_expense_date, '%Y-12-31');
        END CASE;
        
        -- ------------------------------------------------------
        -- Calculer le total déjà dépensé sur cette période
        -- ------------------------------------------------------
        SELECT COALESCE(SUM(amount), 0)
        INTO v_already_spent
        FROM expenses
        WHERE user_id = p_user_id
          AND category_id = p_category_id
          AND expense_date BETWEEN v_period_start AND v_period_end;
        
        -- ------------------------------------------------------
        -- Stocker le montant déjà dépensé pour le retour
        -- ------------------------------------------------------
        SET p_already_spent = v_already_spent;
        
        -- ------------------------------------------------------
        -- Vérifier si la nouvelle dépense dépasse la limite
        -- ------------------------------------------------------
        IF (v_already_spent + p_amount) > v_rule_max_amount THEN
            -- Si l'action est 'block', on interdit la dépense
            IF v_rule_action = 'block' THEN
                SET p_is_allowed = FALSE;
            -- Sinon ('warn' ou 'log'), on autorise
            ELSE
                SET p_is_allowed = TRUE;
            END IF;
        END IF;
    END IF;
    -- ----------------------------------------------------------
    -- La procédure se termine ici
    -- Les valeurs de sortie sont disponibles pour le backend
    -- ----------------------------------------------------------
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `CleanOldAuditLogs` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `CleanOldAuditLogs`()
BEGIN
    DELETE FROM audit_log
    WHERE created_at < DATE_SUB(NOW(), INTERVAL 2 YEAR);
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `DeleteOldAlerts` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `DeleteOldAlerts`(
    IN p_days_old INT
)
BEGIN
    -- ----------------------------------------------------------
    -- Supprimer physiquement les alertes marquées supprimées
    -- depuis plus de p_days_old jours
    -- ----------------------------------------------------------
    DELETE FROM alerts
    WHERE is_deleted = TRUE
      AND created_at < DATE_SUB(NOW(), INTERVAL p_days_old DAY);
    
    -- ----------------------------------------------------------
    -- Option : marquer comme supprimées les alertes très anciennes
    -- (commenté par défaut, à activer si besoin)
    -- ----------------------------------------------------------
    -- UPDATE alerts
    -- SET is_deleted = TRUE
    -- WHERE is_deleted = FALSE
    --   AND created_at < DATE_SUB(NOW(), INTERVAL 365 DAY);
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `DetectAnomaliesForAllUsers` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `DetectAnomaliesForAllUsers`()
BEGIN
    -- ==============================================================
    -- 4.1 RÈGLE N°1 : TRANSACTIONS > 1000€
    -- ==============================================================
    -- On marque comme anomalies toutes les transactions qui dépassent 1000€
    -- et qui ne sont pas déjà marquées.
    -- ==============================================================
    UPDATE transactions_central
    SET 
        is_anomaly = TRUE,
        anomaly_reason = 'Montant supérieur à 1000'
    WHERE 
        amount > 1000                                 -- Seuil de détection
        AND is_anomaly = FALSE                        -- Pas déjà marquée
        -- On traite toutes les transactions, pas seulement les 7 derniers jours
        -- Contrairement à l'événement, on veut une détection complète
    ;
    
    -- ==============================================================
    -- 4.2 RÈGLE N°2 : TRANSACTIONS > 2 × MOYENNE DE L'UTILISATEUR
    -- ==============================================================
    -- Principe identique à daily_detect_anomalies
    -- ==============================================================
    UPDATE transactions_central tc
    JOIN (
        -- ------------------------------------------------------
        -- SOUS-REQUÊTE : Calcul de la moyenne par utilisateur sur 30 jours
        -- ------------------------------------------------------
        SELECT 
            user_id,
            AVG(amount) AS avg_amount
        FROM transactions_central
        WHERE 
            transaction_type IN ('expense', 'income')
            AND transaction_date > DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            AND is_anomaly = FALSE
        GROUP BY user_id
    ) stats ON tc.user_id = stats.user_id
    SET 
        tc.is_anomaly = TRUE,
        tc.anomaly_reason = CONCAT(
            'Montant supérieur à 2x la moyenne (',
            ROUND(stats.avg_amount, 2),
            ')'
        )
    WHERE 
        tc.amount > 2 * stats.avg_amount
        AND tc.is_anomaly = FALSE
        AND tc.transaction_type IN ('expense', 'income');
    
    -- ==============================================================
    -- 4.3 RETOUR DU NOMBRE D'ANOMALIES DÉTECTÉES
    -- ==============================================================
    SELECT 
        COUNT(*) AS anomalies_detected
    FROM transactions_central
    WHERE is_anomaly = TRUE;
    
-- ==============================================================
-- 4.4 FIN DE LA PROCÉDURE
-- ==============================================================
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `GetAuditHistory` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `GetAuditHistory`(
    IN p_table_name VARCHAR(50),
    IN p_record_id VARCHAR(50)
)
BEGIN
    SELECT 
        audit_id,
        user_id,
        user_ip,
        action,
        old_value,
        new_value,
        changed_columns,
        created_at
    FROM audit_log
    WHERE table_name = p_table_name
      AND record_id = p_record_id
    ORDER BY created_at DESC;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `GetDecryptedGoalNotes` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `GetDecryptedGoalNotes`(
    IN p_goal_id INT,
    IN p_user_id VARCHAR(7)
)
BEGIN
    SELECT 
        goal_id,
        goal_name,
        -- Priorité : notes chiffrées si disponibles, sinon notes claires
        COALESCE(
            decrypt_data(encrypt_notes),
            notes
        ) AS decrypted_notes
    FROM savings_goals
    WHERE goal_id = p_goal_id
      AND user_id = p_user_id;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `MarkAlertAsRead` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `MarkAlertAsRead`(
    IN p_alert_id INT,
    IN p_user_id VARCHAR(7)
)
BEGIN
    -- ----------------------------------------------------------
    -- Mettre à jour l'alerte spécifique (si elle appartient à l'user)
    -- ----------------------------------------------------------
    UPDATE alerts
    SET is_read = TRUE
    WHERE alert_id = p_alert_id
      AND user_id = p_user_id
      AND is_read = FALSE;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `MarkAllAlertsAsRead` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `MarkAllAlertsAsRead`(
    IN p_user_id VARCHAR(7)
)
BEGIN
    -- ----------------------------------------------------------
    -- Mettre à jour toutes les alertes non lues de l'utilisateur
    -- ----------------------------------------------------------
    UPDATE alerts
    SET is_read = TRUE
    WHERE user_id = p_user_id
      AND is_read = FALSE;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `MigrateToEncryptedNotes` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `MigrateToEncryptedNotes`()
BEGIN
    -- Migrer savings_goals.notes → savings_goals.encrypt_notes
    UPDATE savings_goals 
    SET encrypt_notes = encrypt_data(notes)
    WHERE notes IS NOT NULL 
      AND encrypt_notes IS NULL;
    
    -- Migrer investments.notes → investments.encrypt_notes
    UPDATE investments 
    SET encrypt_notes = encrypt_data(notes)
    WHERE notes IS NOT NULL 
      AND encrypt_notes IS NULL;
    
    -- Migrer expenses.description → expenses.encrypt_description
    UPDATE expenses 
    SET encrypt_description = encrypt_data(description)
    WHERE description IS NOT NULL 
      AND encrypt_description IS NULL;
    
    SELECT 'Migration terminée' AS status;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `SimulateInvestmentScenarios` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `SimulateInvestmentScenarios`(
    IN p_investment_id INT,
    IN p_user_id VARCHAR(7)
)
BEGIN
    -- ==============================================================
    -- 4.1 DÉCLARATION DES VARIABLES
    -- ==============================================================
    
    -- Informations de base de l'investissement
    DECLARE v_investment_type ENUM('actions', 'obligations', 'fonds communs', 'immobilier', 'cryptomonnaies');
    DECLARE v_amount_invested DECIMAL(12,2);
    DECLARE v_return_rate DECIMAL(5,2);
    DECLARE v_duration_months INT;
    DECLARE v_risk_level ENUM('low', 'medium', 'high');
    
    -- Valeurs futures selon scénarios
    DECLARE v_optimistic_value DECIMAL(15,2);
    DECLARE v_realistic_value DECIMAL(15,2);
    DECLARE v_pessimistic_value DECIMAL(15,2);
    
    -- Taux ajustés selon scénarios
    DECLARE v_optimistic_rate DECIMAL(5,2);
    DECLARE v_pessimistic_rate DECIMAL(5,2);
    
    -- ==============================================================
    -- 4.2 RÉCUPÉRATION DES DONNÉES DE L'INVESTISSEMENT
    -- ==============================================================
    SELECT 
        investment_type,
        amount_invested,
        estimated_return_rate,
        duration_months,
        risk_level
    INTO 
        v_investment_type,
        v_amount_invested,
        v_return_rate,
        v_duration_months,
        v_risk_level
    FROM investments
    WHERE investment_id = p_investment_id
      AND user_id = p_user_id;   -- Sécurité : vérifier que l'investissement appartient à l'utilisateur
    
    -- ==============================================================
    -- 4.3 VALIDATION : INVESTISSEMENT TROUVÉ ?
    -- ==============================================================
    IF v_amount_invested IS NULL THEN
        SIGNAL SQLSTATE '45000' 
        SET MESSAGE_TEXT = 'Investissement non trouvé ou accès non autorisé';
    END IF;
    
    -- ==============================================================
    -- 4.4 CALCUL DES TAUX AJUSTÉS PAR SCÉNARIO
    -- ==============================================================
    -- Ajustement basé sur le niveau de risque pour plus de réalisme
    -- ==============================================================
    
    -- Scénario OPTIMISTE : taux +20% (pour risque élevé) à +50% (crypto)
    CASE v_risk_level
        WHEN 'high' THEN
            SET v_optimistic_rate = v_return_rate * 1.5;   -- +50%
        WHEN 'medium' THEN
            SET v_optimistic_rate = v_return_rate * 1.3;   -- +30%
        WHEN 'low' THEN
            SET v_optimistic_rate = v_return_rate * 1.2;   -- +20%
    END CASE;
    
    -- Scénario RÉALISTE : taux standard (inchangé)
    -- v_realistic_rate = v_return_rate (déjà dans v_return_rate)
    
    -- Scénario PESSIMISTE : taux -20% à -50% selon risque
    CASE v_risk_level
        WHEN 'high' THEN
            SET v_pessimistic_rate = v_return_rate * 0.4;   -- -60%
        WHEN 'medium' THEN
            SET v_pessimistic_rate = v_return_rate * 0.7;   -- -30%
        WHEN 'low' THEN
            SET v_pessimistic_rate = v_return_rate * 0.8;   -- -20%
    END CASE;
    
    -- ==============================================================
    -- 4.5 CALCUL DES VALEURS FUTURES
    -- ==============================================================
    
    -- Valeur future avec taux optimiste
    SET v_optimistic_value = calculate_future_value(
        v_amount_invested,
        v_optimistic_rate,
        v_duration_months
    );
    
    -- Valeur future avec taux réaliste
    SET v_realistic_value = calculate_future_value(
        v_amount_invested,
        v_return_rate,
        v_duration_months
    );
    
    -- Valeur future avec taux pessimiste
    SET v_pessimistic_value = calculate_future_value(
        v_amount_invested,
        v_pessimistic_rate,
        v_duration_months
    );
    
    -- ==============================================================
    -- 4.6 RETOUR DES RÉSULTATS (via SELECT)
    -- ==============================================================
    -- Le résultat est retourné comme un jeu de résultats
    -- Le backend récupère ces valeurs pour les afficher
    -- ==============================================================
    SELECT 
        p_investment_id AS investment_id,
        v_investment_type AS investment_type,
        v_amount_invested AS amount_invested,
        v_duration_months AS duration_months,
        v_risk_level AS risk_level,
        
        -- Scénario optimiste
        ROUND(v_optimistic_value, 2) AS optimistic_value,
        ROUND((v_optimistic_value - v_amount_invested) / v_amount_invested * 100, 2) AS optimistic_return_percent,
        
        -- Scénario réaliste
        ROUND(v_realistic_value, 2) AS realistic_value,
        ROUND((v_realistic_value - v_amount_invested) / v_amount_invested * 100, 2) AS realistic_return_percent,
        
        -- Scénario pessimiste
        ROUND(v_pessimistic_value, 2) AS pessimistic_value,
        ROUND((v_pessimistic_value - v_amount_invested) / v_amount_invested * 100, 2) AS pessimistic_return_percent;
    
-- ==============================================================
-- 4.7 FIN DE LA PROCÉDURE
-- ==============================================================
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 DROP PROCEDURE IF EXISTS `UpdateAllInvestmentsValue` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_unicode_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = '' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `UpdateAllInvestmentsValue`()
BEGIN
    -- ==============================================================
    -- 4.1 DÉCLARATION DES VARIABLES
    -- ==============================================================
    
    -- Variable pour stocker l'ID de l'investissement en cours de traitement
    DECLARE v_investment_id INT;
    
    -- Montant initial investi
    DECLARE v_amount_invested DECIMAL(12,2);
    
    -- Taux de rendement annuel estimé (ex: 7.50 pour 7.5%)
    DECLARE v_estimated_return_rate DECIMAL(5,2);
    
    -- Date de début de l'investissement
    DECLARE v_start_date DATE;
    
    -- Durée totale en mois
    DECLARE v_duration_months INT;
    
    -- Nombre de mois écoulés depuis le début (calculé)
    DECLARE v_months_elapsed INT;
    
    -- Nouvelle valeur calculée (montant initial + intérêts composés)
    DECLARE v_new_value DECIMAL(15,2);
    
    -- Flag indiquant la fin du parcours du curseur
    -- DEFAULT FALSE : on commence, pas encore terminé
    DECLARE v_done BOOLEAN DEFAULT FALSE;
    
    -- ==============================================================
    -- 4.2 DÉCLARATION DU CURSEUR
    -- ==============================================================
    -- Un curseur est comme une boucle qui parcourt les résultats ligne par ligne
    -- Ici, on sélectionne tous les investissements qui ont déjà commencé
    -- ==============================================================
    DECLARE investment_cursor CURSOR FOR
        SELECT 
            investment_id,
            amount_invested,
            estimated_return_rate,
            start_date,
            duration_months
        FROM investments
        WHERE start_date <= CURDATE()      -- Investissement déjà commencé
          AND duration_months > 0;         -- Durée positive (évite division par zéro)
    
    -- ==============================================================
    -- 4.3 GESTIONNAIRE DE FIN DE CURSEUR
    -- ==============================================================
    -- Quand le curseur n'a plus de ligne à lire, MySQL lève une exception 'NOT FOUND'
    -- Ce gestionnaire attrape cette exception et met v_done à TRUE
    -- ==============================================================
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;
    
    -- ==============================================================
    -- 4.4 OUVERTURE DU CURSEUR
    -- ==============================================================
    -- Le curseur est maintenant prêt à être lu
    -- ==============================================================
    OPEN investment_cursor;
    
    -- ==============================================================
    -- 4.5 BOUCLE PRINCIPALE : lecture de chaque investissement
    -- ==============================================================
    read_loop: LOOP
        
        -- ----------------------------------------------------------
        -- Lire la ligne suivante du curseur
        -- Chaque colonne est stockée dans la variable correspondante
        -- ----------------------------------------------------------
        FETCH investment_cursor INTO 
            v_investment_id,
            v_amount_invested,
            v_estimated_return_rate,
            v_start_date,
            v_duration_months;
        
        -- ----------------------------------------------------------
        -- Si plus de ligne à lire (v_done = TRUE), sortir de la boucle
        -- ----------------------------------------------------------
        IF v_done THEN
            LEAVE read_loop;
        END IF;
        
        -- ==========================================================
        -- 4.5.1 CALCUL DU NOMBRE DE MOIS ÉCOULÉS
        -- ==========================================================
        -- TIMESTAMPDIFF(MONTH, date1, date2) retourne la différence en mois
        -- Exemple : DATEDIFF entre 2026-01-15 et 2026-05-10 = environ 4 mois
        -- ==========================================================
        SET v_months_elapsed = TIMESTAMPDIFF(MONTH, v_start_date, CURDATE());
        
        -- ----------------------------------------------------------
        -- Limiter le nombre de mois à la durée totale de l'investissement
        -- Exemple : investissement de 60 mois, mais 70 mois écoulés
        -- On bloque à 60 mois (l'investissement est arrivé à maturité)
        -- ----------------------------------------------------------
        IF v_months_elapsed > v_duration_months THEN
            SET v_months_elapsed = v_duration_months;
        END IF;
        
        -- ----------------------------------------------------------
        -- Si aucun mois n'est écoulé (investissement d'aujourd'hui),
        -- la valeur actuelle est égale au montant initial
        -- ----------------------------------------------------------
        IF v_months_elapsed <= 0 THEN
            SET v_new_value = v_amount_invested;
        ELSE
            -- ------------------------------------------------------
            -- Calcul de la nouvelle valeur avec intérêts composés
            -- Appel à la fonction calculate_future_value
            -- Formule : Principal × (1 + taux_mensuel)^nb_mois
            -- ------------------------------------------------------
            SET v_new_value = calculate_future_value(
                v_amount_invested,
                v_estimated_return_rate,
                v_months_elapsed
            );
        END IF;
        
        -- ==========================================================
        -- 4.5.2 MISE À JOUR DE LA LIGNE DANS investments
        -- ==========================================================
        -- On met à jour la valeur actuelle et la date de modification
        -- ==========================================================
        UPDATE investments
        SET 
            current_value = ROUND(v_new_value, 2),   -- Arrondi à 2 décimales
            updated_at = CURRENT_TIMESTAMP
        WHERE investment_id = v_investment_id;
        
    END LOOP;
    
    -- ==============================================================
    -- 4.6 FERMETURE DU CURSEUR
    -- ==============================================================
    -- Toujours fermer le curseur pour libérer les ressources
    -- ==============================================================
    CLOSE investment_cursor;
    
    -- ==============================================================
    -- 4.7 MESSAGE DE SUCCÈS (optionnel, via SELECT)
    -- ==============================================================
    SELECT 'Mise à jour des investissements terminée' AS message;
    
-- ==============================================================
-- 4.8 FIN DE LA PROCÉDURE
-- ==============================================================
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Final view structure for view `anomalies_active_view`
--

/*!50001 DROP VIEW IF EXISTS `anomalies_active_view`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `anomalies_active_view` AS select `tc`.`trans_id` AS `trans_id`,`tc`.`user_id` AS `user_id`,`tc`.`transaction_type` AS `transaction_type`,`tc`.`reference_id` AS `reference_id`,`tc`.`amount` AS `amount`,`tc`.`transaction_date` AS `transaction_date`,`tc`.`description` AS `description`,`tc`.`location` AS `location`,`tc`.`is_anomaly` AS `is_anomaly`,`tc`.`anomaly_reason` AS `anomaly_reason`,`tc`.`created_at` AS `transaction_created_at`,`c`.`category_name` AS `category_name`,(to_days(curdate()) - to_days(`tc`.`transaction_date`)) AS `days_since_transaction`,(case when (`tc`.`amount` > 1000) then 'Élevée' when (`tc`.`amount` > 500) then 'Moyenne' else 'Faible' end) AS `severity` from (`transactions_central` `tc` left join `categories` `c` on((`tc`.`category_id` = `c`.`category_id`))) where (`tc`.`is_anomaly` = true) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `cashflow_view`
--

/*!50001 DROP VIEW IF EXISTS `cashflow_view`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `cashflow_view` AS select `aggregated`.`user_id` AS `user_id`,`aggregated`.`month` AS `month`,`aggregated`.`total_inflows` AS `total_inflows`,`aggregated`.`total_outflows` AS `total_outflows`,`aggregated`.`net_cashflow` AS `net_cashflow`,`aggregated`.`savings_rate_percent` AS `savings_rate_percent` from (select `transactions_central`.`user_id` AS `user_id`,date_format(`transactions_central`.`transaction_date`,'%Y-%m') AS `month`,sum((case when (`transactions_central`.`transaction_type` = 'income') then `transactions_central`.`amount` else 0 end)) AS `total_inflows`,sum((case when (`transactions_central`.`transaction_type` = 'expense') then `transactions_central`.`amount` else 0 end)) AS `total_outflows`,(sum((case when (`transactions_central`.`transaction_type` = 'income') then `transactions_central`.`amount` else 0 end)) - sum((case when (`transactions_central`.`transaction_type` = 'expense') then `transactions_central`.`amount` else 0 end))) AS `net_cashflow`,(case when (sum((case when (`transactions_central`.`transaction_type` = 'income') then `transactions_central`.`amount` else 0 end)) = 0) then 0 else round((((sum((case when (`transactions_central`.`transaction_type` = 'income') then `transactions_central`.`amount` else 0 end)) - sum((case when (`transactions_central`.`transaction_type` = 'expense') then `transactions_central`.`amount` else 0 end))) / sum((case when (`transactions_central`.`transaction_type` = 'income') then `transactions_central`.`amount` else 0 end))) * 100),2) end) AS `savings_rate_percent` from `transactions_central` group by `transactions_central`.`user_id`,date_format(`transactions_central`.`transaction_date`,'%Y-%m')) `aggregated` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `expense_vs_budget_view`
--

/*!50001 DROP VIEW IF EXISTS `expense_vs_budget_view`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `expense_vs_budget_view` AS select `e`.`user_id` AS `user_id`,`c`.`category_id` AS `category_id`,`c`.`category_name` AS `category_name`,`c`.`default_budget_percent` AS `budget_percent`,coalesce(sum(`e`.`amount`),0) AS `actually_spent`,(coalesce((select sum(`i`.`amount`) from `income` `i` where ((`i`.`user_id` = `e`.`user_id`) and (`i`.`income_date` between date_format(curdate(),'%Y-%m-01') and last_day(curdate())))),0) * (`c`.`default_budget_percent` / 100)) AS `budget_recommended`,(coalesce(sum(`e`.`amount`),0) - (coalesce((select sum(`i`.`amount`) from `income` `i` where ((`i`.`user_id` = `e`.`user_id`) and (`i`.`income_date` between date_format(curdate(),'%Y-%m-01') and last_day(curdate())))),0) * (`c`.`default_budget_percent` / 100))) AS `budget_gap`,(case when (coalesce(sum(`e`.`amount`),0) <= (coalesce((select sum(`i`.`amount`) from `income` `i` where ((`i`.`user_id` = `e`.`user_id`) and (`i`.`income_date` between date_format(curdate(),'%Y-%m-01') and last_day(curdate())))),0) * (`c`.`default_budget_percent` / 100))) then 'OK' when (coalesce(sum(`e`.`amount`),0) <= ((coalesce((select sum(`i`.`amount`) from `income` `i` where ((`i`.`user_id` = `e`.`user_id`) and (`i`.`income_date` between date_format(curdate(),'%Y-%m-01') and last_day(curdate())))),0) * (`c`.`default_budget_percent` / 100)) * 1.2)) then 'Attention' else 'Dépassé' end) AS `status` from (`expenses` `e` join `categories` `c` on((`e`.`category_id` = `c`.`category_id`))) where (`e`.`expense_date` between date_format(curdate(),'%Y-%m-01') and last_day(curdate())) group by `e`.`user_id`,`c`.`category_id`,`c`.`category_name`,`c`.`default_budget_percent` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `investment_diversification_view`
--

/*!50001 DROP VIEW IF EXISTS `investment_diversification_view`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `investment_diversification_view` AS select `i`.`user_id` AS `user_id`,`i`.`investment_type` AS `investment_type`,sum(`i`.`amount_invested`) AS `total_by_type`,round(((sum(`i`.`amount_invested`) / (select sum(`i2`.`amount_invested`) from `investments` `i2` where (`i2`.`user_id` = `i`.`user_id`))) * 100),2) AS `percent_by_type`,(case when (`i`.`investment_type` in ('actions','cryptomonnaies')) then 'high' when (`i`.`investment_type` in ('immobilier','fonds communs')) then 'medium' when (`i`.`investment_type` = 'obligations') then 'low' else 'medium' end) AS `risk_by_type` from `investments` `i` group by `i`.`user_id`,`i`.`investment_type` union all select `investments`.`user_id` AS `user_id`,'Tous types' AS `investment_type`,sum(`investments`.`amount_invested`) AS `total_by_type`,100.00 AS `percent_by_type`,`investments`.`risk_level` AS `risk_by_type` from `investments` group by `investments`.`user_id`,`investments`.`risk_level` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `investment_future_value_view`
--

/*!50001 DROP VIEW IF EXISTS `investment_future_value_view`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `investment_future_value_view` AS select `i`.`investment_id` AS `investment_id`,`i`.`user_id` AS `user_id`,`i`.`investment_type` AS `investment_type`,`i`.`amount_invested` AS `amount_invested`,`i`.`current_value` AS `current_value`,`i`.`estimated_return_rate` AS `estimated_return_rate`,`i`.`duration_months` AS `duration_months`,`i`.`start_date` AS `start_date`,(`i`.`start_date` + interval `i`.`duration_months` month) AS `maturity_date`,`calculate_future_value`(`i`.`amount_invested`,`i`.`estimated_return_rate`,`i`.`duration_months`) AS `future_value`,(`calculate_future_value`(`i`.`amount_invested`,`i`.`estimated_return_rate`,`i`.`duration_months`) - `i`.`amount_invested`) AS `estimated_gain`,round((((`calculate_future_value`(`i`.`amount_invested`,`i`.`estimated_return_rate`,`i`.`duration_months`) / nullif(`i`.`amount_invested`,0)) - 1) * 100),2) AS `estimated_return_percent`,`i`.`risk_level` AS `risk_level`,`i`.`notes` AS `notes`,(case when ((`i`.`start_date` + interval `i`.`duration_months` month) <= curdate()) then 'Arrivé à échéance' when ((`i`.`start_date` + interval `i`.`duration_months` month) <= (curdate() + interval 30 day)) then 'Proche échéance' else 'En cours' end) AS `maturity_status` from `investments` `i` where (`i`.`duration_months` > 0) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `monthly_expense_comparison`
--

/*!50001 DROP VIEW IF EXISTS `monthly_expense_comparison`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `monthly_expense_comparison` AS select `e`.`user_id` AS `user_id`,date_format(`e`.`expense_date`,'%Y-%m') AS `month`,sum(`e`.`amount`) AS `total_expenses`,count(0) AS `transaction_count`,round(avg(`e`.`amount`),2) AS `avg_expense`,max(`e`.`amount`) AS `max_expense`,min(`e`.`amount`) AS `min_expense` from `expenses` `e` group by `e`.`user_id`,date_format(`e`.`expense_date`,'%Y-%m') */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `net_worth_view`
--

/*!50001 DROP VIEW IF EXISTS `net_worth_view`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `net_worth_view` AS select `u`.`user_id` AS `user_id`,`u`.`pseudo` AS `pseudo`,coalesce((select sum(`sg`.`current_amount`) from `savings_goals` `sg` where (`sg`.`user_id` = `u`.`user_id`)),0) AS `total_savings`,coalesce((select sum(coalesce(`i`.`current_value`,`i`.`amount_invested`)) from `investments` `i` where (`i`.`user_id` = `u`.`user_id`)),0) AS `total_investments`,(coalesce((select sum(`sg`.`current_amount`) from `savings_goals` `sg` where (`sg`.`user_id` = `u`.`user_id`)),0) + coalesce((select sum(coalesce(`i`.`current_value`,`i`.`amount_invested`)) from `investments` `i` where (`i`.`user_id` = `u`.`user_id`)),0)) AS `total_assets`,0 AS `total_liabilities`,((coalesce((select sum(`sg`.`current_amount`) from `savings_goals` `sg` where (`sg`.`user_id` = `u`.`user_id`)),0) + coalesce((select sum(coalesce(`i`.`current_value`,`i`.`amount_invested`)) from `investments` `i` where (`i`.`user_id` = `u`.`user_id`)),0)) - 0) AS `net_worth`,curdate() AS `calculation_date` from `users` `u` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `savings_progress_view`
--

/*!50001 DROP VIEW IF EXISTS `savings_progress_view`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `savings_progress_view` AS select `sg`.`user_id` AS `user_id`,`sg`.`goal_id` AS `goal_id`,`sg`.`goal_name` AS `goal_name`,`sg`.`goal_type` AS `goal_type`,`sg`.`target_amount` AS `target_amount`,`sg`.`current_amount` AS `current_amount`,round(((`sg`.`current_amount` / nullif(`sg`.`target_amount`,0)) * 100),2) AS `progress_percent`,greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) AS `remaining_amount`,greatest(0,(to_days(`sg`.`deadline`) - to_days(curdate()))) AS `days_remaining`,greatest(0,timestampdiff(MONTH,curdate(),`sg`.`deadline`)) AS `months_remaining`,`sg`.`monthly_recommended` AS `monthly_recommended`,(case when (`sg`.`current_amount` >= `sg`.`target_amount`) then 'Atteint' when (`sg`.`deadline` < curdate()) then 'Expiré' when ((`sg`.`monthly_recommended` > 0) and ((`sg`.`current_amount` / nullif(`sg`.`monthly_recommended`,0)) < (timestampdiff(MONTH,`sg`.`created_at`,curdate()) * 0.8))) then 'En retard' else 'En cours' end) AS `status`,`sg`.`deadline` AS `deadline`,`sg`.`notes` AS `notes`,`sg`.`created_at` AS `created_at`,`sg`.`updated_at` AS `updated_at` from `savings_goals` `sg` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `savings_projection_view`
--

/*!50001 DROP VIEW IF EXISTS `savings_projection_view`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `savings_projection_view` AS select `sg`.`goal_id` AS `goal_id`,`sg`.`user_id` AS `user_id`,`sg`.`goal_name` AS `goal_name`,`sg`.`goal_type` AS `goal_type`,`sg`.`target_amount` AS `target_amount`,`sg`.`current_amount` AS `current_amount`,greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) AS `remaining_amount`,`sg`.`monthly_recommended` AS `monthly_recommended`,round((`sg`.`monthly_recommended` * 1.2),2) AS `monthly_optimistic`,ceiling((greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) / nullif((`sg`.`monthly_recommended` * 1.2),0))) AS `months_needed_optimistic`,(curdate() + interval ceiling((greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) / nullif((`sg`.`monthly_recommended` * 1.2),0))) month) AS `projected_date_optimistic`,round(`sg`.`monthly_recommended`,2) AS `monthly_realistic`,ceiling((greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) / nullif(`sg`.`monthly_recommended`,0))) AS `months_needed_realistic`,(curdate() + interval ceiling((greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) / nullif(`sg`.`monthly_recommended`,0))) month) AS `projected_date_realistic`,round((`sg`.`monthly_recommended` * 0.8),2) AS `monthly_pessimistic`,ceiling((greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) / nullif((`sg`.`monthly_recommended` * 0.8),0))) AS `months_needed_pessimistic`,(curdate() + interval ceiling((greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) / nullif((`sg`.`monthly_recommended` * 0.8),0))) month) AS `projected_date_pessimistic`,`sg`.`deadline` AS `original_deadline`,(case when ((curdate() + interval ceiling((greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) / nullif(`sg`.`monthly_recommended`,0))) month) <= `sg`.`deadline`) then 'OK' when ((curdate() + interval ceiling((greatest(0,(`sg`.`target_amount` - `sg`.`current_amount`)) / nullif((`sg`.`monthly_recommended` * 1.2),0))) month) <= `sg`.`deadline`) then 'Risqué' else 'Urgent' end) AS `feasibility_status` from `savings_goals` `sg` where (`sg`.`current_amount` < `sg`.`target_amount`) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `user_dashboard_view`
--

/*!50001 DROP VIEW IF EXISTS `user_dashboard_view`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `user_dashboard_view` AS select `u`.`user_id` AS `user_id`,`u`.`pseudo` AS `pseudo`,coalesce((select sum(`e`.`amount`) from `expenses` `e` where ((`e`.`user_id` = `u`.`user_id`) and (`e`.`expense_date` between date_format(curdate(),'%Y-%m-01') and last_day(curdate())))),0) AS `current_month_expenses`,coalesce((select sum(`sg`.`current_amount`) from `savings_goals` `sg` where (`sg`.`user_id` = `u`.`user_id`)),0) AS `total_savings`,coalesce((select sum(`i`.`amount_invested`) from `investments` `i` where (`i`.`user_id` = `u`.`user_id`)),0) AS `total_invested`,coalesce(round((select avg(((`sg`.`current_amount` / `sg`.`target_amount`) * 100)) from `savings_goals` `sg` where ((`sg`.`user_id` = `u`.`user_id`) and (`sg`.`target_amount` > 0))),2),0) AS `avg_goal_progress_percent`,coalesce((select count(0) from `savings_goals` `sg` where ((`sg`.`user_id` = `u`.`user_id`) and (`sg`.`current_amount` >= `sg`.`target_amount`))),0) AS `goals_achieved`,`u`.`last_login` AS `last_login`,`u`.`created_at` AS `account_created_at` from `users` `u` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-06-30 17:51:47
