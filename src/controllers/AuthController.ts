import type {Request, Response} from 'express'
import User from '../models/User'
import { checkPassword, hashPassword } from '../utils/auth'
import Token from '../models/Token'
import { generateToken } from '../utils/token'
import { AuthEmail } from '../emails/AuthEmails'
import { generateJWT } from '../utils/jwt'

export class AuthController {
    static createAccount = async (req: Request, res: Response) => {
        try {
            const { password, email } = req.body

            // Prevenir duplicados
            const userExists = await User.findOne({email})
            if(userExists) {
                const error = new Error('User with this email already exists')
                return res.status(409).json({error: error.message})
            }

            // Crea un Usuario
            const user = new User(req.body)
            user.confirmed = false

            // Hash Password
            user.password = await hashPassword(password)

            // Generar el Token
            const token = new Token()
            token.token = generateToken()
            token.user = user._id

            // Enviar el Email
            AuthEmail.sendConfirmationEmail({
                email: user.email,
                name: user.name,
                token: token.token
            })

            await Promise.allSettled([
                user.save(),
                token.save()
            ])

            res.send('Account created, check your email to confirm it')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static confirmAccount = async (req: Request, res: Response) => {
        try {
            const { token } = req.body

            const tokenExists = await Token.findOne({token})
            if(!tokenExists) {
                const error = new Error('Invalid token')
                return res.status(404).json({error: error.message})
            }

            const user = await User.findById(tokenExists.user)
            user.confirmed = true

            await Promise.allSettled([
                user.save(),
                tokenExists.deleteOne()
            ])
            res.send('Account Confirmed Successfully')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static login = async (req: Request, res: Response) => {
        try {
            const { email, password } = req.body
            const user = await User.findOne({email})
            if(!user) {
                const error = new Error("User doesn't exists")
                return res.status(404).json({error: error.message})
            }

            if(!user.confirmed) {
                const token = new Token()
                token.user = user._id
                token.token = generateToken()
                await token.save()

                // Enviar el Email
                AuthEmail.sendConfirmationEmail({
                email: user.email,
                name: user.name,
                token: token.token
            })
                const error = new Error("This account hasn't been confirmed, we have sent a new confirmation email")
                return res.status(401).json({error: error.message})
            }

            // Revisar password
            const isPasswordCorrect = await checkPassword(password, user.password)
            if(!isPasswordCorrect) { 
                const error = new Error("Incorrect password")
                return res.status(401).json({error: error.message})
            }
            
            const token = generateJWT({id: user._id})
            res.send(token)

        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static requestConfirmationCode = async (req: Request, res: Response) => {
        try {
            const { email } = req.body

            // Usuario Existe
            const user = await User.findOne({email})
            if(!user) {
                const error = new Error("User doesn't exists")
                return res.status(404).json({error: error.message})
            }

            if(user.confirmed) {
                const error = new Error("User is already confirmed")
                return res.status(403).json({error: error.message})
            }

            // Generar el Token
            const token = new Token()
            token.token = generateToken()
            token.user = user._id

            // Enviar el Email
            AuthEmail.sendConfirmationEmail({
                email: user.email,
                name: user.name,
                token: token.token
            })

            await Promise.allSettled([
                user.save(),
                token.save()
            ])

            res.send('We have sent a new token to your email')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static forgotPassword = async (req: Request, res: Response) => {
        try {
            const { email } = req.body

            // Usuario Existe
            const user = await User.findOne({email})
            if(!user) {
                const error = new Error("User doesn't exists")
                return res.status(404).json({error: error.message})
            }

            // Generar el Token
            const token = new Token()
            token.token = generateToken()
            token.user = user._id
            await token.save()

            // Enviar el Email
            AuthEmail.sendPasswordResetToken({
                email: user.email,
                name: user.name,
                token: token.token
            })

            res.send('We have sent the instructions to your email')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static validateToken = async (req: Request, res: Response) => {
        try {
            const { token } = req.body

            const tokenExists = await Token.findOne({token})
            if(!tokenExists) {
                const error = new Error('Invalid token')
                return res.status(404).json({error: error.message})
            }
            res.send('Valid token, enter your new password')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static updatePasswordWithToken = async (req: Request, res: Response) => {
        try {
            const { token } = req.params

            const tokenExists = await Token.findOne({token})
            if(!tokenExists) {
                const error = new Error('Invalid token')
                return res.status(404).json({error: error.message})
            }

            const user = await User.findById(tokenExists.user)
            user.password = await hashPassword(req.body.password)

            await Promise.allSettled([
                user.save(),
                tokenExists.deleteOne()
            ])

            res.send('Password Reseted Successfully')
        } catch (error) {
            res.status(500).json({error: 'An error has ocurred'})
        }
    }

    static user = async (req: Request, res: Response) => {
        return res.json(req.user)
    }

    static updateProfile = async (req: Request, res: Response) => {
        const { name, email } = req.body

        const userExists = await User.findOne({email})
        if(userExists && userExists._id.toString() != req.user._id.toString()) {
            const error = new Error('User with this email already exists')
            return res.status(409).json({error: error.message})
        }

        req.user.name = name
        req.user.email = email
        
        try {
            await req.user.save()
            res.send('Profile Updated Successfully')
        } catch (error) {
            res.status(500).send('An error has ocurred')
        }
    }

    static updateCurrentUserPassword = async (req: Request, res: Response) => {
        const { current_password, password  } = req.body

        const user = await User.findById(req.user._id)
        const isPasswordCorrect = await checkPassword(current_password, user.password)
        if(!isPasswordCorrect) {
            const error = new Error('Current password is incorrect')
            return res.status(401).json({error: error.message})
        }

        try {
            user.password = await hashPassword(password)
            await user.save()
            res.send('Password Changed Successfully')
        } catch (error) {
            res.status(500).send('An error has ocurred')
        }
    }

    static checkPassword = async (req: Request, res: Response) => {
        try {
           const { password } = req.body

           const user = await User.findById(req.user._id)

           const isPasswordCorrect = await checkPassword(password, user.password)
            if(!isPasswordCorrect) { 
                const error = new Error("Incorrect password")
                return res.status(401).json({error: error.message})
            }
            res.send('Correct password')
        } catch (error) {
            res.status(500).send('An error has ocurred')
        }
    }

}